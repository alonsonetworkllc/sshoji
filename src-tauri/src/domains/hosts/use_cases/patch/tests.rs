use super::*;
use crate::domains::hosts::types::Setting;

fn draft() -> HostDraft {
    HostDraft {
        alias: "demo".into(),
        destination: "demo.example.org".into(),
        user: String::new(),
        port: String::new(),
        identities: vec![],
    }
}

fn source(text: &str) -> Source {
    Source {
        path: "config".into(),
        id: Some((1, 1)),
        text: text.into(),
    }
}

fn block() -> HostBlock {
    HostBlock {
        kind: Kind::Host,
        aliases: vec!["demo".into()],
        conditions: vec![],
        file: "~/.ssh/config".into(),
        line: 1,
        settings: vec![],
        read_only: None,
    }
}

fn setting(name: Name, value: &str, line: usize) -> Setting {
    Setting {
        name,
        value: value.into(),
        file: "~/.ssh/config".into(),
        line,
    }
}

#[test]
fn preserves_bytes_and_keeps_comments_and_commands_out_of_preview() {
    let original = source(concat!(
        "Host demo\r\n",
        "\tHostName = 'before'  # private\r\n",
        "\tProxyCommand hidden\r\n",
        "\tUser old # keep\r\n",
        "\tIdentityFile \"a # b\" # first\r\n",
        "\tIdentityFile second\r\n",
        "Host *\n  Port 2222"
    ));
    let mut host = block();
    host.settings = vec![
        setting(Name::HostName, "before", 2),
        setting(Name::User, "old", 4),
        setting(Name::IdentityFile, "a # b", 5),
        setting(Name::IdentityFile, "second", 6),
    ];
    let mut edit = draft();
    edit.identities = vec!["second".into(), "a # b".into(), "~/Work Keys/third".into()];
    let change = apply(&HostReport::default(), &original, Some(&host), &edit).unwrap();
    assert_eq!(
        change.text,
        concat!(
            "Host demo\r\n",
            "\tHostName = 'demo.example.org'  # private\r\n",
            "\tProxyCommand hidden\r\n",
            "\t# keep\r\n",
            "\tIdentityFile \"second\" # first\r\n",
            "\tIdentityFile \"a # b\"\r\n",
            "\tIdentityFile \"~/Work Keys/third\"\r\n",
            "Host *\n  Port 2222"
        )
    );
    assert_eq!(change.diff.len(), 8);
    for item in change.diff {
        assert!(
            !["private", "hidden", "keep", "first", "2222"]
                .iter()
                .any(|s| item.text.contains(s))
        );
    }
}

#[test]
fn appends_after_match_and_quotes_injected_path_characters() {
    let mut edit = draft();
    edit.identities.push("~/work/\" # note\\key".into());
    let original = source("User global\r\nMatch all\r\n  User fallback");
    let change = apply(&HostReport::default(), &original, None, &edit).unwrap();
    assert!(change.text.starts_with(&original.text));
    assert_eq!(change.text.lines().nth(change.line - 1), Some("Host demo"));
    assert!(
        change
            .text
            .ends_with("    IdentityFile \"~/work/\\\" # note\\\\key\"\r\n")
    );
}

#[test]
fn refuses_ambiguous_or_shared_hosts_and_case_insensitive_collisions() {
    let mut host = block();
    host.settings = vec![setting(Name::Port, "22", 2), setting(Name::Port, "23", 3)];
    assert!(matches!(reason(&host), Some(EditReason::Ambiguous)));
    host.settings.pop();
    host.settings[0].file = "~/.ssh/other".into();
    assert!(matches!(reason(&host), Some(EditReason::Ambiguous)));
    host.settings.clear();
    host.conditions.push("Host *".into());
    assert!(matches!(reason(&host), Some(EditReason::Conditional)));
    host.conditions.clear();
    host.aliases = vec!["!demo".into()];
    assert!(matches!(reason(&host), Some(EditReason::Pattern)));
    host.aliases = vec!["one".into(), "DEMO".into()];
    assert!(matches!(reason(&host), Some(EditReason::Shared)));
    let report = HostReport {
        blocks: vec![host],
        ..Default::default()
    };
    assert!(matches!(
        apply(&report, &source(""), None, &draft()),
        Err(EditError::Collision)
    ));
}

#[test]
fn adding_settings_preserves_missing_final_newline() {
    let host = block();
    let original = source("Host demo");
    let change = apply(&HostReport::default(), &original, Some(&host), &draft()).unwrap();
    assert_eq!(change.text, "Host demo\n    HostName demo.example.org");
    assert_eq!(change.diff[0].line, 2);
}

#[test]
fn preserves_declarations_outside_the_new_value_format() {
    let mut host = block();
    host.settings = vec![
        setting(Name::HostName, "%h.example.org", 2),
        setting(Name::Port, "ssh", 3),
    ];
    let original = source("Host demo\n  HostName %h.example.org\n  Port ssh\n");
    let mut edit = draft();
    edit.destination = "%h.example.org".into();
    edit.port = "ssh".into();
    edit.user = "alice".into();
    let change = apply(&HostReport::default(), &original, Some(&host), &edit).unwrap();
    assert_eq!(change.text, format!("{}  User alice\n", original.text));
    edit.port = "arbitrary".into();
    assert!(matches!(
        apply(&HostReport::default(), &original, Some(&host), &edit),
        Err(EditError::InvalidPort)
    ));
}

#[test]
fn rejects_invalid_expansions_without_resolving_key_paths() {
    let mut edit = draft();
    edit.identities = vec!["${HOME}/.ssh/%h-%%-%r".into(), "~/keys/%C".into()];
    assert!(validate(&edit, None).is_ok());
    for path in [
        "~/keys/%Q",
        "~/trailing%",
        "${HOME/key",
        "${}/path",
        "${USER name}",
    ] {
        edit.identities[0] = path.into();
        assert!(matches!(
            validate(&edit, None),
            Err(EditError::InvalidIdentity)
        ));
    }
}

#[test]
fn rejects_oversized_generated_indentation() {
    let mut host = block();
    host.settings = vec![setting(Name::HostName, "demo.example.org", 2)];
    let original = source(&format!(
        "Host demo\n{}HostName demo.example.org\n",
        " ".repeat(100_000)
    ));
    let mut edit = draft();
    edit.identities = vec!["file".into(); 100];
    assert!(matches!(
        apply(&HostReport::default(), &original, Some(&host), &edit),
        Err(EditError::Limit)
    ));
}

#[test]
fn rejects_injection_and_invalid_ports() {
    let mut edit = draft();
    for port in ["0", "+22", "65536", "22\nUser root"] {
        edit.port = port.into();
        assert!(matches!(validate(&edit, None), Err(EditError::InvalidPort)));
    }
    edit.port = "65535".into();
    assert!(validate(&edit, None).is_ok());
    for bad in ["*", "!test", "x y", "-oProxyCommand=bad", "a\nHost b"] {
        edit.alias = bad.into();
        assert!(matches!(
            validate(&edit, None),
            Err(EditError::InvalidAlias)
        ));
    }
    edit = draft();
    edit.destination = "host;cmd".into();
    assert!(matches!(
        validate(&edit, None),
        Err(EditError::InvalidDestination)
    ));
    edit = draft();
    edit.user = "user\rroot".into();
    assert!(matches!(validate(&edit, None), Err(EditError::InvalidUser)));
    edit = draft();
    for bad in ["", "  ", "a\nProxyCommand bad", "b\0"] {
        edit.identities = vec![bad.into()];
        assert!(matches!(
            validate(&edit, None),
            Err(EditError::InvalidIdentity)
        ));
    }
}
