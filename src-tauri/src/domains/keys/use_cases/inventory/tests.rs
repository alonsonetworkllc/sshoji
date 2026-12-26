use super::*;
mod bounds;
use crate::domains::hosts::use_cases::read;
use std::fs;

fn fixture(config: &str) -> (tempfile::TempDir, PathBuf, HostReport) {
    let dir = tempfile::tempdir().unwrap();
    let home = dir.path().canonicalize().unwrap();
    fs::create_dir(home.join(".ssh")).unwrap();
    fs::write(home.join(".ssh/config"), config).unwrap();
    let report = read::execute(&home);
    (dir, home, report)
}

#[test]
fn unresolved_expressions_do_not_hide_literal_files() {
    let (_dir, home, report) = fixture("Host db\n IdentityFile ~/.ssh/%h.pem\n");
    fs::write(home.join(".ssh/%h.pem"), PUBLIC).unwrap();
    let inventory = execute(&home, &report, &[], &[]);
    let expression = inventory
        .keys
        .iter()
        .find(|k| k.status == Status::Unresolved)
        .unwrap();
    assert_eq!(expression.links[0].alias, "db");
    let file = inventory
        .keys
        .iter()
        .find(|k| k.kind == Kind::Public)
        .unwrap();
    assert_eq!(file.path, expression.path);
    assert!(file.links.is_empty());
}

#[test]
fn maps_patterns_negations_none_and_dynamic_paths() {
    let (_dir, home, report) = fixture(
        "Host web1 WEB1 web2\nHost web? !web2\n IdentityFile ~/Work/key\nHost web2\n IdentityFile none\nHost db\n IdentityFile %h.pem\nMatch exec false\n IdentityFile ~/maybe\n",
    );
    let inventory = execute(&home, &report, &[], &[]);
    assert_eq!(inventory.revision, report.revision);
    let find = |path| inventory.keys.iter().find(|k| k.path == path).unwrap();
    let work = find("~/Work/key");
    assert_eq!(work.status, Status::Missing);
    assert!(
        work.links
            .iter()
            .any(|l| l.row == 0 && l.alias == "web1" && l.origin == Origin::Inherited)
    );
    assert!(!work.links.iter().any(|l| l.alias == "WEB1"));
    assert!(!work.links.iter().any(|l| l.alias == "web2"));
    assert_eq!(find("%h.pem").status, Status::Unresolved);
    assert_eq!(find("~/maybe").links[0].origin, Origin::Conditional);
    assert!(!inventory.keys.iter().any(|k| k.path == "none"));
}

const PUBLIC: &str =
    "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

#[test]
fn limits_external_discovery_to_exact_paths_and_directory_grants() {
    let (_dir, home, _) = fixture("");
    let folder = home.join("keys");
    fs::create_dir_all(folder.join("nested")).unwrap();
    let key = folder.join("one");
    fs::write(&key, PUBLIC).unwrap();
    fs::write(folder.join("nested/two"), PUBLIC).unwrap();
    fs::write(folder.join("notes"), "unrelated").unwrap();
    fs::write(
        home.join(".ssh/config"),
        format!("Host test\n IdentityFile {}\n", key.display()),
    )
    .unwrap();
    let report = read::execute(&home);
    let single = execute(&home, &report, &[], &[]);
    assert_eq!(single.keys.len(), 1);
    assert_eq!(single.keys[0].kind, Kind::Public);
    assert_eq!(single.keys[0].links[0].declared, key.to_str().unwrap());
    let denied = execute(&home, &report, &[folder.clone()], &[]);
    assert!(!denied.keys.iter().any(|k| k.path.ends_with("two")));
    let saved = [folder.to_str().unwrap().to_owned(), "~/gone".to_owned()];
    let all = execute(&home, &report, &[], &saved);
    assert_eq!(
        all.folders.iter().map(|f| f.missing).collect::<Vec<_>>(),
        [false, true]
    );
    assert_eq!(all.keys.len(), 2);
    assert_eq!(all.keys[0].fingerprint, all.keys[1].fingerprint);
}

#[test]
fn possible_defaults_only_for_hosts_without_declared_identities() {
    let (_dir, home, report) =
        fixture("Host a\nHost b\n IdentityFile none\nHost c\n IdentityFile ~/other\n");
    fs::write(home.join(".ssh/id_ed25519"), PUBLIC).unwrap();
    let inventory = execute(&home, &report, &[], &[]);
    let key = inventory
        .keys
        .iter()
        .find(|k| k.path == "~/.ssh/id_ed25519")
        .unwrap();
    assert_eq!(key.links.len(), 1);
    assert_eq!(key.links[0].alias, "a");
    assert_eq!(key.links[0].origin, Origin::Default);
}

#[cfg(unix)]
#[test]
fn agent_sockets_do_not_make_the_scan_incomplete() {
    let (_dir, home, report) = fixture("Host a\n");
    fs::create_dir(home.join(".ssh/agent")).unwrap();
    let _agent = std::os::unix::net::UnixListener::bind(home.join(".ssh/agent/s")).unwrap();
    let inventory = execute(&home, &report, &[], &[]);
    assert!(!inventory.partial);
    assert!(inventory.keys.is_empty());
    std::os::unix::fs::symlink(home.join("other"), home.join(".ssh/agent/link")).unwrap();
    assert!(execute(&home, &report, &[], &[]).partial);
}

#[cfg(unix)]
#[test]
fn does_not_traverse_linked_ancestors() {
    let (_dir, home, report) = fixture("Host a\n IdentityFile ~/.ssh/link/key\n");
    fs::create_dir(home.join("other")).unwrap();
    fs::write(home.join("other/key"), PUBLIC).unwrap();
    std::os::unix::fs::symlink(home.join("other"), home.join(".ssh/link")).unwrap();
    let inventory = execute(&home, &report, &[], &["~/.ssh/link".to_owned()]);
    assert!(inventory.partial);
    assert_eq!(inventory.keys.len(), 1);
    assert!(inventory.keys[0].fingerprint.is_none());
}
