use super::types::{
    Action::{self, *},
    Preferences, Settings, Terminal, Theme, Workspace, WorkspaceError,
};
use super::use_cases::{organize, rename, settings};
use crate::domains::hosts::types::HostReport;
use crate::domains::hosts::use_cases::read;
use std::path::Path;

const FILE: &str = "~/.ssh/config";
const BEFORE: &str = "Host one two\n  HostName shared\n";
const AFTER: &str = "Host two three\n  HostName shared\n";

#[test]
fn batch_group_add_rolls_back_if_any_machine_is_stale() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let run = |action| organize::execute(home, &report, action);
    let view = run(SaveGroup {
        id: None,
        name: "Shared".into(),
        color: None,
        icon: None,
        hosts: None,
        keys: None,
    })
    .unwrap();
    let group = view.groups[0].id.clone();
    let one = id(&view, "one");
    let two = id(&view, "two");
    run(UpdateMachine {
        id: one.clone(),
        description: String::new(),
        icon: String::new(),
        color: Some("violet".into()),
        groups: vec![],
    })
    .unwrap();

    assert!(matches!(
        run(AddGroupItems {
            group: group.clone(),
            kind: "host".into(),
            ids: vec![one.clone(), "missing".into()],
        }),
        Err(WorkspaceError::Stale)
    ));
    assert!(
        workspace(home, &report)
            .machines
            .iter()
            .all(|machine| machine.groups.is_empty())
    );

    let view = run(AddGroupItems {
        group: group.clone(),
        kind: "host".into(),
        ids: vec![one, two],
    })
    .unwrap();
    assert!(
        view.machines
            .iter()
            .all(|machine| machine.groups.contains(&group))
    );
    assert_eq!(
        view.machines
            .iter()
            .find(|machine| machine.alias == "one")
            .unwrap()
            .color,
        "violet"
    );
}

#[test]
fn bulk_changes_reach_every_item_or_none_and_leave_other_details_alone() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let run = |action| organize::execute(home, &report, action);
    let view = run(SaveGroup {
        id: None,
        name: "Shared".into(),
        color: None,
        icon: None,
        hosts: None,
        keys: None,
    })
    .unwrap();
    let group = view.groups[0].id.clone();
    let ids = vec![id(&view, "one"), id(&view, "two")];
    run(UpdateMachine {
        id: ids[0].clone(),
        description: "Keep me".into(),
        icon: String::new(),
        color: Some("violet".into()),
        groups: vec![],
    })
    .unwrap();
    let stale = vec![ids[0].clone(), "missing".into()];
    let icon = |ids: &[String]| SetIcon {
        kind: "host".into(),
        ids: ids.to_vec(),
        icon: "server".into(),
    };

    assert!(matches!(run(icon(&stale)), Err(WorkspaceError::Stale)));
    let favorite = SetFavorite {
        ids: stale,
        favorite: true,
    };
    assert!(matches!(run(favorite), Err(WorkspaceError::Stale)));
    let untouched = workspace(home, &report).machines;
    assert!(untouched.iter().all(|m| m.icon.is_empty() && !m.favorite));

    run(icon(&ids)).unwrap();
    run(AddGroupItems {
        group: group.clone(),
        kind: "host".into(),
        ids: ids.clone(),
    })
    .unwrap();
    let view = run(SetFavorite {
        ids: ids.clone(),
        favorite: true,
    })
    .unwrap();
    assert!(view.machines.iter().all(|machine| {
        machine.icon == "server" && machine.favorite && machine.groups == [group.clone()]
    }));
    let one = view.machines.iter().find(|m| m.id == ids[0]).unwrap();
    assert_eq!(
        (one.description.as_str(), one.color.as_str()),
        ("Keep me", "violet")
    );

    let view = run(RemoveGroupItems {
        group,
        kind: "host".into(),
        ids,
    })
    .unwrap();
    assert!(view.machines.iter().all(|m| m.groups.is_empty()));
}

#[test]
fn bulk_key_changes_keep_what_was_saved_before() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let run = |action| organize::execute(home, &report, action);
    run(UpdateKey {
        path: "~/.ssh/a".into(),
        icon: String::new(),
        color: Some("violet".into()),
        groups: vec![],
    })
    .unwrap();
    let icon = |ids: Vec<String>| SetIcon {
        kind: "key".into(),
        ids,
        icon: "key".into(),
    };
    assert!(matches!(
        run(icon(vec!["~/.ssh/a".into(), String::new()])),
        Err(WorkspaceError::Invalid)
    ));
    let view = run(icon(vec!["~/.ssh/a".into(), "~/.ssh/b".into()])).unwrap();
    assert_eq!(view.keys.len(), 2);
    assert!(view.keys.iter().all(|key| key.icon == "key"));
    let kept = view.keys.iter().find(|key| key.path == "~/.ssh/a").unwrap();
    assert_eq!(kept.color, "violet");
}

#[test]
fn legacy_groups_migrate_without_losing_memberships() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let db = crate::clients::sqlite::open(home).unwrap();
    db.execute_batch(include_str!("repositories/schema.sql"))
        .unwrap();
    db.execute(
        "INSERT INTO group_name(id, name) VALUES ('legacy', 'Legacy')",
        [],
    )
    .unwrap();
    db.execute(
        "INSERT INTO machine(id, file, alias) VALUES ('machine', '~/.ssh/config', 'one')",
        [],
    )
    .unwrap();
    db.execute(
        "INSERT INTO membership(machine_id, group_id) VALUES ('machine', 'legacy')",
        [],
    )
    .unwrap();
    drop(db);

    let view = workspace(home, &report);
    assert!(view.groups[0].hosts && view.groups[0].keys);
    assert_eq!(
        view.machines
            .iter()
            .find(|m| m.id == "machine")
            .unwrap()
            .groups,
        ["legacy"]
    );
}

#[test]
fn legacy_key_colors_default_without_losing_existing_icons() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let db = crate::clients::sqlite::open(home).unwrap();
    db.execute_batch(
        "CREATE TABLE key_metadata (path TEXT PRIMARY KEY NOT NULL, icon TEXT NOT NULL DEFAULT '');
         INSERT INTO key_metadata(path, icon) VALUES ('~/.ssh/build', 'server');",
    )
    .unwrap();
    drop(db);

    let view = workspace(home, &report);
    assert_eq!(view.keys[0].icon, "server");
    assert_eq!(view.keys[0].color, "");
}

#[test]
fn machine_color_migrates_and_survives_updates_and_reassignment() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let db = crate::clients::sqlite::open(home).unwrap();
    db.execute_batch(
        "CREATE TABLE machine (
            id TEXT PRIMARY KEY NOT NULL, file TEXT NOT NULL,
            alias TEXT NOT NULL COLLATE NOCASE,
            attached INTEGER NOT NULL DEFAULT 1,
            description TEXT NOT NULL DEFAULT '', icon TEXT NOT NULL DEFAULT '',
            next_number INTEGER NOT NULL DEFAULT 1
        );
        INSERT INTO machine(id, file, alias, description)
        VALUES ('legacy', '~/.ssh/config', 'one', 'preserved');",
    )
    .unwrap();
    drop(db);

    let view = workspace(home, &report);
    let machine = view.machines.iter().find(|m| m.id == "legacy").unwrap();
    assert_eq!(machine.description, "preserved");
    assert_eq!(machine.color, "");
    assert_eq!(serde_json::to_value(machine).unwrap()["color"], "");
    let update = |color: Option<&str>| {
        organize::execute(
            home,
            &report,
            UpdateMachine {
                id: "legacy".into(),
                description: String::new(),
                icon: String::new(),
                color: color.map(str::to_owned),
                groups: vec![],
            },
        )
    };
    update(Some(" blue ")).unwrap();
    update(None).unwrap();
    assert!(matches!(
        update(Some(&"x".repeat(65))),
        Err(WorkspaceError::Invalid)
    ));
    let view = workspace(home, &report);
    assert_eq!(
        view.machines
            .iter()
            .find(|m| m.id == "legacy")
            .unwrap()
            .color,
        "blue"
    );

    let report = config(home, "Host two spare\n");
    let view = workspace(home, &report);
    assert!(
        view.machines
            .iter()
            .any(|m| m.id == "legacy" && !m.attached && m.color == "blue")
    );
    let spare = id(&view, "spare");
    let two = id(&view, "two");
    organize::execute(
        home,
        &report,
        UpdateMachine {
            id: two.clone(),
            description: String::new(),
            icon: String::new(),
            color: Some("red".into()),
            groups: vec![],
        },
    )
    .unwrap();
    assert!(matches!(
        organize::execute(
            home,
            &report,
            ReassignMachine {
                id: "legacy".into(),
                target: two
            }
        ),
        Err(WorkspaceError::Conflict)
    ));
    let view = organize::execute(
        home,
        &report,
        ReassignMachine {
            id: "legacy".into(),
            target: spare,
        },
    )
    .unwrap();
    assert_eq!(
        view.machines
            .iter()
            .find(|m| m.id == "legacy")
            .unwrap()
            .color,
        "blue"
    );
    let view = organize::execute(
        home,
        &report,
        UpdateMachine {
            id: "legacy".into(),
            description: String::new(),
            icon: String::new(),
            color: Some(String::new()),
            groups: vec![],
        },
    )
    .unwrap();
    assert_eq!(
        view.machines
            .iter()
            .find(|m| m.id == "legacy")
            .unwrap()
            .color,
        ""
    );
}

#[test]
fn group_scopes_and_key_metadata_survive_restart_and_invalid_edits() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let run = |action| organize::execute(home, &report, action);
    let view = run(SaveGroup {
        id: None,
        name: "Shared".into(),
        color: Some("blue".into()),
        icon: Some("folder".into()),
        hosts: None,
        keys: None,
    })
    .unwrap();
    let group = view.groups[0].id.clone();
    assert!(view.groups[0].hosts && view.groups[0].keys);
    let one = id(&view, "one");
    run(UpdateMachine {
        id: one.clone(),
        description: String::new(),
        icon: String::new(),
        color: None,
        groups: vec![group.clone()],
    })
    .unwrap();
    run(UpdateKey {
        path: "/tmp/example-key".into(),
        icon: "key".into(),
        color: Some("green".into()),
        groups: vec![group.clone()],
    })
    .unwrap();
    run(SaveGroup {
        id: Some(group.clone()),
        name: "Shared".into(),
        color: None,
        icon: None,
        hosts: Some(false),
        keys: None,
    })
    .unwrap();
    run(UpdateMachine {
        id: one.clone(),
        description: "changed".into(),
        icon: String::new(),
        color: None,
        groups: vec![],
    })
    .unwrap();
    assert!(matches!(
        run(SaveGroup {
            id: Some(group.clone()),
            name: "Shared".into(),
            color: None,
            icon: None,
            hosts: None,
            keys: Some(false),
        }),
        Err(WorkspaceError::Invalid)
    ));
    assert!(
        run(UpdateKey {
            path: "/tmp/example-key".into(),
            icon: "other".into(),
            color: Some("red".into()),
            groups: vec!["missing".into()],
        })
        .is_err()
    );
    assert!(matches!(
        run(UpdateKey {
            path: "\0".into(),
            icon: String::new(),
            color: None,
            groups: vec![],
        }),
        Err(WorkspaceError::Invalid)
    ));
    assert!(matches!(
        run(UpdateKey {
            path: "/tmp/example-key".into(),
            icon: "x".repeat(65),
            color: None,
            groups: vec![],
        }),
        Err(WorkspaceError::Invalid)
    ));
    assert!(matches!(
        run(SaveGroup {
            id: Some(group.clone()),
            name: "Shared".into(),
            color: Some("x".repeat(65)),
            icon: None,
            hosts: None,
            keys: None,
        }),
        Err(WorkspaceError::Invalid)
    ));
    let view = workspace(home, &report);
    assert_eq!(view.groups[0].color, "blue");
    assert_eq!(view.groups[0].icon, "folder");
    assert!(!view.groups[0].hosts && view.groups[0].keys);
    assert_eq!(
        view.machines.iter().find(|m| m.id == one).unwrap().groups,
        vec![group.clone()]
    );
    assert_eq!(view.keys[0].path, "/tmp/example-key");
    assert_eq!(view.keys[0].icon, "key");
    assert_eq!(view.keys[0].groups, vec![group.clone()]);
    run(SaveGroup {
        id: Some(group.clone()),
        name: "Shared".into(),
        color: None,
        icon: None,
        hosts: Some(true),
        keys: Some(false),
    })
    .unwrap();
    let view = run(UpdateKey {
        path: "/tmp/example-key".into(),
        icon: "changed".into(),
        color: None,
        groups: vec![],
    })
    .unwrap();
    assert_eq!(view.keys[0].groups, vec![group.clone()]);
    assert_eq!(view.keys[0].color, "green");
    let view = run(DeleteGroup { id: group }).unwrap();
    assert!(view.keys[0].groups.is_empty());
}

fn config(home: &Path, text: &str) -> HostReport {
    let dir = home.join(".ssh");
    std::fs::create_dir_all(&dir).unwrap();
    std::fs::write(dir.join("config"), text).unwrap();
    read::execute(home)
}

fn workspace(home: &Path, report: &HostReport) -> Workspace {
    organize::execute(home, report, Read).unwrap()
}

fn id(view: &Workspace, alias: &str) -> String {
    view.machines
        .iter()
        .find(|m| m.alias == alias && m.attached)
        .unwrap()
        .id
        .clone()
}

#[test]
fn a_second_save_recovers_the_literal_rename_even_when_patterns_also_changed() {
    use crate::domains::hosts::{
        types::BlockSession,
        use_cases::{preview, save},
    };
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let before = "Host one *.dev !old\n";
    let after = "Host three *.prod !new\n";
    let report = config(home, before);
    let original = id(&workspace(home, &report), "one");
    let updated = config(home, after);
    rename::prepare(
        home,
        &report,
        FILE,
        &report.blocks[0].aliases,
        &updated.blocks[0].aliases,
        before,
        after,
    )
    .unwrap();
    let reviews = preview::Reviews::default();
    let request = BlockSession {
        revision: updated.revision,
        row: Some(0),
        draft: None,
        text: Some(format!("{after}    Port 2222\n")),
    };
    let review = preview::execute(home, &reviews, request).unwrap();
    save::execute(home, Some(home), &reviews, &review.id).unwrap();
    assert_eq!(
        id(&workspace(home, &read::execute(home)), "three"),
        original
    );
}

#[test]
fn incomplete_reports_cannot_discard_the_pending_rename() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let one = id(&workspace(home, &report), "one");
    rename::prepare(
        home,
        &report,
        FILE,
        &["one".into(), "two".into()],
        &["two".into(), "three".into()],
        BEFORE,
        AFTER,
    )
    .unwrap();
    let mut incomplete = HostReport::default();
    incomplete.status = crate::domains::hosts::types::Status::Unreadable;
    assert_eq!(
        rename::reconcile(home, &incomplete),
        Err(WorkspaceError::Unavailable)
    );
    assert_eq!(id(&workspace(home, &config(home, AFTER)), "three"), one);
}

#[test]
fn ambiguous_header_replacements_never_pair_aliases_by_position() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let original = workspace(home, &report);
    let one = id(&original, "one");
    organize::execute(
        home,
        &report,
        SaveAnnotation {
            id: one.clone(),
            number: None,
            text: "keep".into(),
        },
    )
    .unwrap();
    let after = "Host three four\n  HostName shared\n";
    rename::prepare(
        home,
        &report,
        FILE,
        &["one".into(), "two".into()],
        &["three".into(), "four".into()],
        BEFORE,
        after,
    )
    .unwrap();
    let view = workspace(home, &config(home, after));
    assert!(view.machines.iter().any(|m| m.id == one && !m.attached));
    assert_ne!(id(&view, "three"), one);
    assert_ne!(id(&view, "four"), one);
}

#[test]
fn unavailable_database_blocks_rename_preparation() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    std::fs::create_dir(home.join("workspace.sqlite3")).unwrap();
    assert_eq!(
        rename::prepare(
            home,
            &report,
            FILE,
            &["one".into(), "two".into()],
            &["two".into(), "three".into()],
            BEFORE,
            AFTER
        ),
        Err(WorkspaceError::Unavailable)
    );
}

#[test]
fn invalid_edits_leave_existing_machine_and_notes_intact() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let one = id(&workspace(home, &report), "one");
    let run = |action| organize::execute(home, &report, action);
    for text in ["  ".into(), "a".repeat(4001)] {
        assert!(matches!(
            run(SaveAnnotation {
                id: one.clone(),
                number: None,
                text
            }),
            Err(WorkspaceError::Invalid)
        ));
    }
    for (description, icon) in [
        ("a".repeat(1001), String::new()),
        (String::new(), "b".repeat(65)),
    ] {
        assert!(matches!(
            run(UpdateMachine {
                id: one.clone(),
                description,
                icon,
                color: None,
                groups: vec![]
            }),
            Err(WorkspaceError::Invalid)
        ));
    }
    assert!(matches!(
        run(SaveGroup {
            id: None,
            name: "a".repeat(81),
            color: None,
            icon: None,
            hosts: None,
            keys: None
        }),
        Err(WorkspaceError::Invalid)
    ));
    let view = run(SaveAnnotation {
        id: one.clone(),
        number: None,
        text: "  first  ".into(),
    })
    .unwrap();
    let machine = view.machines.iter().find(|m| m.id == one).unwrap();
    assert_eq!(machine.annotations[0].number, 1);
    assert_eq!(machine.annotations[0].text, "first");
    assert!(machine.description.is_empty() && machine.icon.is_empty());
}

#[test]
fn restart_resolves_both_sides_of_interrupted_rename() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let original = workspace(home, &report);
    let one = id(&original, "one");
    organize::execute(
        home,
        &report,
        UpdateMachine {
            id: one.clone(),
            description: String::new(),
            icon: String::new(),
            color: Some("green".into()),
            groups: vec![],
        },
    )
    .unwrap();
    organize::execute(
        home,
        &report,
        SaveAnnotation {
            id: one.clone(),
            number: None,
            text: "keep".into(),
        },
    )
    .unwrap();
    let prepare = || {
        rename::prepare(
            home,
            &report,
            FILE,
            &["one".into(), "two".into()],
            &["two".into(), "three".into()],
            BEFORE,
            AFTER,
        )
        .unwrap()
    };
    prepare();
    assert_eq!(id(&workspace(home, &report), "one"), one);
    prepare();
    let saved = config(home, AFTER);
    let view = workspace(home, &saved);
    assert_eq!(id(&view, "three"), one);
    assert_eq!(
        view.machines.iter().find(|m| m.id == one).unwrap().color,
        "green"
    );
    assert_eq!(id(&view, "two"), id(&original, "two"));
    assert_eq!(
        view.machines
            .iter()
            .find(|m| m.id == one)
            .unwrap()
            .annotations[0]
            .text,
        "keep"
    );
    rename::reconcile(home, &saved).unwrap();
    assert_eq!(id(&workspace(home, &saved), "three"), one);
}

#[test]
fn unexpected_source_never_inherits_a_pending_link() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let one = id(&workspace(home, &report), "one");
    organize::execute(
        home,
        &report,
        SaveAnnotation {
            id: one.clone(),
            number: None,
            text: "keep".into(),
        },
    )
    .unwrap();
    rename::prepare(
        home,
        &report,
        FILE,
        &["one".into(), "two".into()],
        &["two".into(), "three".into()],
        BEFORE,
        AFTER,
    )
    .unwrap();
    let external = config(home, "Host three two\n  HostName other\n");
    let view = workspace(home, &external);
    assert_ne!(id(&view, "three"), one);
    assert!(view.machines.iter().any(|m| m.id == one && !m.attached));
}

#[test]
fn duplicate_aliases_detach_and_reassignment_never_merges_metadata() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let original = workspace(home, &report);
    let one = id(&original, "one");
    let two = id(&original, "two");
    for machine in [&one, &two] {
        organize::execute(
            home,
            &report,
            SaveAnnotation {
                id: machine.clone(),
                number: None,
                text: machine.clone(),
            },
        )
        .unwrap();
    }
    let report = config(home, "Host one two !ignore * ?rule\nHost ONE spare\n");
    let view = workspace(home, &report);
    assert_eq!(view.machines.len(), 3);
    assert!(view.machines.iter().any(|m| m.id == one && !m.attached));
    let assign = |target| {
        organize::execute(
            home,
            &report,
            ReassignMachine {
                id: one.clone(),
                target,
            },
        )
    };
    assert!(matches!(assign(two), Err(WorkspaceError::Conflict)));
    let view = assign(id(&view, "spare")).unwrap();
    assert_eq!(id(&view, "spare"), one);
    assert_eq!(
        view.machines
            .iter()
            .find(|m| m.id == one)
            .unwrap()
            .annotations[0]
            .text,
        one
    );
}

#[test]
fn only_an_unlinked_machine_can_be_forgotten_with_everything_saved_on_it() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let original = workspace(home, &report);
    let (one, two) = (id(&original, "one"), id(&original, "two"));
    organize::execute(
        home,
        &report,
        SaveAnnotation {
            id: one.clone(),
            number: None,
            text: "note".into(),
        },
    )
    .unwrap();
    organize::execute(home, &report, forward(&one, None, 15432)).unwrap();
    let forget =
        |report, id: &str| organize::execute(home, report, DeleteMachine { id: id.into() });
    assert!(matches!(forget(&report, &one), Err(WorkspaceError::Stale)));
    let kept = workspace(home, &report);
    let machine = kept.machines.iter().find(|m| m.id == one).unwrap();
    assert_eq!((machine.annotations.len(), machine.forwards.len()), (1, 1));

    let report = config(home, "Host two\n");
    assert!(
        workspace(home, &report)
            .machines
            .iter()
            .any(|m| m.id == one)
    );
    let view = forget(&report, &one).unwrap();
    assert!(view.machines.iter().all(|m| m.id == two));
    assert!(matches!(forget(&report, &one), Err(WorkspaceError::Stale)));
}

#[test]
fn groups_and_numbered_notes_survive_restart_without_changing_config() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let run = |action| organize::execute(home, &report, action);
    let one = id(&workspace(home, &report), "one");
    let group = |name: &str| {
        run(SaveGroup {
            id: None,
            name: name.into(),
            color: None,
            icon: None,
            hosts: None,
            keys: None,
        })
    };
    group("Alpha").unwrap();
    assert!(matches!(group(" alpha "), Err(WorkspaceError::Conflict)));
    let groups: Vec<_> = group("Beta")
        .unwrap()
        .groups
        .into_iter()
        .map(|g| g.id)
        .collect();
    let update = |groups| {
        run(UpdateMachine {
            id: one.clone(),
            description: "prod".into(),
            icon: "server".into(),
            color: None,
            groups,
        })
    };
    update(groups.clone()).unwrap();
    assert!(update(vec!["missing".into()]).is_err());
    let save = |number, text: &str| {
        run(SaveAnnotation {
            id: one.clone(),
            number,
            text: text.into(),
        })
    };
    save(None, "first").unwrap();
    save(None, "second").unwrap();
    save(Some(1), "edited").unwrap();
    run(DeleteAnnotation {
        id: one.clone(),
        number: 2,
    })
    .unwrap();
    save(None, "third").unwrap();
    let view = workspace(home, &report);
    let machine = view.machines.iter().find(|m| m.id == one).unwrap();
    assert_eq!(machine.groups.len(), 2);
    assert_eq!(machine.description, "prod");
    assert_eq!(machine.icon, "server");
    assert_eq!(machine.annotations[0].text, "edited");
    assert_eq!(machine.annotations[1].number, 3);
    run(SaveGroup {
        id: Some(groups[1].clone()),
        name: "renamed".into(),
        color: None,
        icon: None,
        hosts: None,
        keys: None,
    })
    .unwrap();
    let view = run(DeleteGroup {
        id: groups[0].clone(),
    })
    .unwrap();
    assert_eq!(view.groups[0].name, "renamed");
    assert_eq!(
        view.machines.iter().find(|m| m.id == one).unwrap().groups,
        groups[1..]
    );
    assert_eq!(
        std::fs::read_to_string(home.join(".ssh/config")).unwrap(),
        BEFORE
    );
}

fn forward(id: &str, previous: Option<u16>, listen_port: i64) -> Action {
    SaveForward {
        id: id.into(),
        previous,
        listen_port,
        target_host: " db.internal ".into(),
        target_port: 5432,
        label: " Database ".into(),
        open_to_network: true,
    }
}

type ActionFor = fn(&str) -> Action;

#[test]
fn a_removed_host_with_only_a_star_or_a_last_connection_leaves_nothing_behind() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, "Host one two\n");
    let one = id(&workspace(home, &report), "one");
    let star = SetFavorite {
        ids: vec![one.clone()],
        favorite: true,
    };
    organize::execute(home, &report, star).unwrap();
    organize::execute(home, &report, RecordConnection { id: one, at: 1 }).unwrap();

    let view = workspace(home, &config(home, "Host two\n"));
    assert_eq!(view.machines.len(), 1);
    assert_eq!(view.machines[0].alias, "two");
}

#[test]
fn connection_facts_upgrade_and_survive_detachment_and_reassignment() {
    let facts: [(&str, ActionFor); 3] = [
        ("favorite", |id| SetFavorite {
            ids: vec![id.into()],
            favorite: true,
        }),
        ("lastConnected", |id| RecordConnection {
            id: id.into(),
            at: 1_700_000_000,
        }),
        ("forwards", |id| forward(id, None, 15432)),
    ];
    for (name, set) in facts {
        let temp = tempfile::tempdir().unwrap();
        let home = temp.path();
        let report = config(home, BEFORE);
        let db = crate::clients::sqlite::open(home).unwrap();
        db.execute_batch(
            "CREATE TABLE machine (
                id TEXT PRIMARY KEY NOT NULL, file TEXT NOT NULL,
                alias TEXT NOT NULL COLLATE NOCASE,
                attached INTEGER NOT NULL DEFAULT 1,
                description TEXT NOT NULL DEFAULT '', icon TEXT NOT NULL DEFAULT '',
                color TEXT NOT NULL DEFAULT '', next_number INTEGER NOT NULL DEFAULT 1
            );
            INSERT INTO machine(id, file, alias, icon)
            VALUES ('legacy', '~/.ssh/config', 'one', 'server');",
        )
        .unwrap();
        drop(db);
        let fact = |view: &Workspace| {
            let machine = view.machines.iter().find(|m| m.id == "legacy").unwrap();
            serde_json::to_value(machine).unwrap()[name].clone()
        };

        let view = workspace(home, &report);
        let machine = view.machines.iter().find(|m| m.id == "legacy").unwrap();
        assert_eq!(machine.icon, "server");
        assert!(!machine.favorite && machine.last_connected.is_none());
        assert!(machine.forwards.is_empty());

        organize::execute(
            home,
            &report,
            UpdateMachine {
                id: "legacy".into(),
                description: "Kept".into(),
                icon: String::new(),
                color: None,
                groups: vec![],
            },
        )
        .unwrap();
        let expected = fact(&organize::execute(home, &report, set("legacy")).unwrap());

        let report = config(home, "Host two spare\n");
        let view = workspace(home, &report);
        assert!(
            !view
                .machines
                .iter()
                .find(|m| m.id == "legacy")
                .unwrap()
                .attached
        );
        assert_eq!(fact(&view), expected, "{name}");
        assert!(matches!(
            organize::execute(home, &report, set("legacy")),
            Err(WorkspaceError::Stale)
        ));

        let (two, spare) = (id(&view, "two"), id(&view, "spare"));
        let assign = |target| {
            let id = "legacy".into();
            organize::execute(home, &report, ReassignMachine { id, target })
        };
        let occupied = match set(&two) {
            SaveForward { .. } => Some(forward(&two, None, 15433)),
            RecordConnection { .. } => None,
            action => Some(action),
        };
        if let Some(action) = occupied {
            organize::execute(home, &report, action).unwrap();
            assert!(matches!(assign(two), Err(WorkspaceError::Conflict)));
        }
        let view = assign(spare).unwrap();
        assert_eq!(id(&view, "spare"), "legacy");
        assert_eq!(fact(&view), expected, "{name}");
    }
}

#[test]
fn reassignment_keeps_the_newer_connection() {
    for (old, new, expected) in [
        (Some(100), Some(200), 200),
        (Some(200), Some(100), 200),
        (None, Some(100), 100),
    ] {
        let temp = tempfile::tempdir().unwrap();
        let home = temp.path();
        let report = config(home, "Host one\n");
        let one = id(&workspace(home, &report), "one");
        let connect = |report: &HostReport, id: &str, at| {
            let id = id.into();
            organize::execute(home, report, RecordConnection { id, at }).unwrap()
        };
        organize::execute(home, &report, forward(&one, None, 15432)).unwrap();
        if let Some(at) = old {
            connect(&report, &one, at);
        }
        let report = config(home, "Host two\n");
        let two = id(&workspace(home, &report), "two");
        if let Some(at) = new {
            connect(&report, &two, at);
        }
        let reassign = ReassignMachine {
            id: one.clone(),
            target: two,
        };
        let view = organize::execute(home, &report, reassign).unwrap();
        assert_eq!(view.machines.len(), 1);
        assert_eq!(view.machines[0].id, one);
        assert_eq!(view.machines[0].last_connected, Some(expected));
    }
}

#[test]
fn an_unlinked_host_can_give_up_its_port() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, "Host one\n");
    let one = id(&workspace(home, &report), "one");
    organize::execute(home, &report, forward(&one, None, 15432)).unwrap();

    let report = config(home, "Host two\n");
    let run = |action| organize::execute(home, &report, action);
    let two = id(&workspace(home, &report), "two");
    assert!(matches!(
        run(forward(&two, None, 15432)),
        Err(WorkspaceError::Conflict)
    ));
    assert!(matches!(
        run(forward(&one, Some(15432), 15440)),
        Err(WorkspaceError::Stale)
    ));
    let view = run(DeleteForward {
        id: one,
        listen_port: 15432,
    })
    .unwrap();
    assert_eq!(view.machines.len(), 1);
    let view = run(forward(&two, None, 15432)).unwrap();
    assert_eq!(view.machines[0].forwards[0].listen_port, 15432);
}

#[test]
fn one_port_belongs_to_one_forward_across_hosts() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let run = |action| organize::execute(home, &report, action);
    let view = workspace(home, &report);
    let (one, two) = (id(&view, "one"), id(&view, "two"));
    let ports = |view: &Workspace, id: &str| -> Vec<u16> {
        let machine = view.machines.iter().find(|m| m.id == id).unwrap();
        machine.forwards.iter().map(|f| f.listen_port).collect()
    };
    run(forward(&one, None, 15433)).unwrap();
    let view = run(forward(&one, None, 15432)).unwrap();
    assert_eq!(ports(&view, &one), [15432, 15433]);
    let machine = view.machines.iter().find(|m| m.id == one).unwrap();
    assert_eq!(
        serde_json::to_value(&machine.forwards[0]).unwrap(),
        serde_json::json!({
            "listenPort": 15432, "targetHost": "db.internal",
            "targetPort": 5432, "label": "Database", "openToNetwork": true,
            "favorite": false
        })
    );

    for taken in [
        forward(&two, None, 15432),
        forward(&one, None, 15432),
        forward(&one, Some(15433), 15432),
    ] {
        assert!(matches!(run(taken), Err(WorkspaceError::Conflict)));
    }
    for missing in [
        forward(&two, Some(15432), 15440),
        forward("missing", None, 15440),
        DeleteForward {
            id: two.clone(),
            listen_port: 15432,
        },
    ] {
        assert!(matches!(run(missing), Err(WorkspaceError::Stale)));
    }
    run(forward(&one, Some(15432), 15432)).unwrap();
    let view = run(forward(&one, Some(15432), 15440)).unwrap();
    assert_eq!(ports(&view, &one), [15433, 15440]);
    let view = run(DeleteForward {
        id: one.clone(),
        listen_port: 15440,
    })
    .unwrap();
    assert_eq!(ports(&view, &one), [15433]);
    let view = run(forward(&two, None, 15440)).unwrap();
    assert_eq!(ports(&view, &two), [15440]);
}

#[test]
fn a_forward_saved_before_the_network_choice_stays_on_this_computer() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let one = id(&workspace(home, &report), "one");
    organize::execute(home, &report, forward(&one, None, 15432)).unwrap();
    crate::clients::sqlite::open(home)
        .unwrap()
        .execute_batch("ALTER TABLE port_forward DROP COLUMN open_to_network")
        .unwrap();
    let view = workspace(home, &report);
    let machine = view.machines.iter().find(|m| m.id == one).unwrap();
    assert_eq!(machine.forwards.len(), 1);
    assert!(!machine.forwards[0].open_to_network);
}

#[test]
fn a_favorite_forward_stays_one_when_edited_and_older_forwards_start_without_it() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let one = id(&workspace(home, &report), "one");
    let act = |action| organize::execute(home, &report, action);
    let favorite = |view: &Workspace| {
        let machine = view.machines.iter().find(|m| m.id == one).unwrap();
        machine.forwards[0].favorite
    };
    act(forward(&one, None, 15432)).unwrap();
    crate::clients::sqlite::open(home)
        .unwrap()
        .execute_batch("ALTER TABLE port_forward DROP COLUMN favorite")
        .unwrap();
    assert!(!favorite(&workspace(home, &report)));

    let star = |listen_port| SetForwardFavorite {
        listen_port,
        favorite: true,
    };
    assert!(favorite(&act(star(15432)).unwrap()));
    assert!(favorite(&act(forward(&one, Some(15432), 15433)).unwrap()));
    assert!(matches!(act(star(15432)), Err(WorkspaceError::Stale)));
}

#[test]
fn rejects_forwards_that_ssh_could_misread() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home, BEFORE);
    let one = id(&workspace(home, &report), "one");
    let save = |listen_port, host: &str, target_port, label: &str| {
        organize::execute(
            home,
            &report,
            SaveForward {
                id: one.clone(),
                previous: None,
                listen_port,
                target_host: host.into(),
                target_port,
                label: label.into(),
                open_to_network: false,
            },
        )
        .map(|_| ())
    };
    let long = "a".repeat(254);
    for (listen, host, target, label) in [
        (1023, "localhost", 80, ""),
        (65536, "localhost", 80, ""),
        (-1, "localhost", 80, ""),
        (15432, "localhost", 0, ""),
        (15432, "localhost", 65536, ""),
        (15432, "  ", 80, ""),
        (15432, "-oProxyCommand", 80, ""),
        (15432, "a b", 80, ""),
        (15432, "[::1]", 80, ""),
        (15432, "/tmp/socket", 80, ""),
        (15432, "é", 80, ""),
        (15432, &long, 80, ""),
        (15432, "localhost", 80, &long[..81]),
    ] {
        assert_eq!(
            save(listen, host, target, label),
            Err(WorkspaceError::Invalid),
            "{listen} {host} {target}"
        );
    }
    save(1024, &long[..253], 1, &long[..80]).unwrap();
    save(65535, "fe80::1", 65535, "").unwrap();
}

#[test]
fn settings_default_and_keep_the_last_choice() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    assert_eq!(settings::read(home).unwrap(), Preferences::default());
    assert!(!settings::saved(home).unwrap());
    for (terminal, name, theme) in [
        (Some(Terminal::Warp), "config", "light"),
        (Some(Terminal::Iterm), "name", "dark"),
        (Some(Terminal::Apple), "lastConnected", "system"),
        (Some(Terminal::System), "config", "dark"),
        (Some(Terminal::GnomeTerminal), "config", "dark"),
        (Some(Terminal::GnomeConsole), "config", "dark"),
        (Some(Terminal::Konsole), "config", "dark"),
        (Some(Terminal::Ghostty), "config", "dark"),
        (Some(Terminal::Kitty), "config", "dark"),
        (Some(Terminal::Alacritty), "config", "dark"),
        (Some(Terminal::Wezterm), "config", "dark"),
        (Some(Terminal::Xterm), "config", "dark"),
        (None, "config", "dark"),
    ] {
        let preferences: Preferences = serde_json::from_value(serde_json::json!({
            "terminal": terminal, "hostSort": name, "sortReversed": true, "theme": theme, "language": "uk"
        }))
        .unwrap();
        settings::save(home, &preferences).unwrap();
        assert_eq!(settings::read(home).unwrap(), preferences);
    }
    assert!(settings::saved(home).unwrap());
    let invalid = Preferences {
        language: Some("'; rm".into()),
        ..Preferences::default()
    };
    assert_eq!(
        settings::save(home, &invalid),
        Err(WorkspaceError::Conflict)
    );
    let view = Settings {
        preferences: Preferences::default(),
        terminals: vec![Terminal::Iterm, Terminal::Apple],
        first_start: true,
    };
    assert_eq!(
        serde_json::to_value(view).unwrap(),
        serde_json::json!({
            "terminal": null, "hostSort": "config", "sortReversed": false,
            "theme": "system", "language": null, "terminals": ["iterm", "terminal"], "firstStart": true
        })
    );
}

#[test]
fn settings_from_before_linux_keep_their_values_and_accept_its_terminals() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    crate::clients::sqlite::open(home)
        .unwrap()
        .execute_batch(
            "CREATE TABLE settings (
                id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
                terminal TEXT CHECK (terminal IN ('warp', 'iterm', 'terminal')),
                host_sort TEXT NOT NULL DEFAULT 'config',
                sort_reversed INTEGER NOT NULL DEFAULT 0,
                theme TEXT NOT NULL DEFAULT 'system'
             );
             INSERT INTO settings VALUES (1, 'iterm', 'name', 1, 'dark');",
        )
        .unwrap();
    let mut preferences = settings::read(home).unwrap();
    assert_eq!(
        serde_json::to_value(&preferences).unwrap(),
        serde_json::json!({
            "terminal": "iterm", "hostSort": "name", "sortReversed": true, "theme": "dark", "language": null
        })
    );
    preferences.terminal = Some(Terminal::Konsole);
    settings::save(home, &preferences).unwrap();
    assert_eq!(settings::read(home).unwrap(), preferences);
}

#[test]
fn settings_from_before_ptyxis_keep_their_values_and_accept_it() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    crate::clients::sqlite::open(home)
        .unwrap()
        .execute_batch(
            "CREATE TABLE settings (
                id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
                terminal TEXT CHECK (terminal IN (
                    'warp', 'iterm', 'terminal', 'system', 'gnomeTerminal', 'gnomeConsole', 'konsole',
                    'ghostty', 'kitty', 'alacritty', 'wezterm', 'xterm'
                )),
                host_sort TEXT NOT NULL DEFAULT 'config',
                sort_reversed INTEGER NOT NULL DEFAULT 0,
                theme TEXT NOT NULL DEFAULT 'system'
             );
             INSERT INTO settings VALUES (1, 'konsole', 'name', 1, 'dark');",
        )
        .unwrap();
    let mut preferences = settings::read(home).unwrap();
    assert_eq!(
        serde_json::to_value(&preferences).unwrap(),
        serde_json::json!({
            "terminal": "konsole", "hostSort": "name", "sortReversed": true, "theme": "dark", "language": null
        })
    );
    preferences.terminal = Some(Terminal::Ptyxis);
    settings::save(home, &preferences).unwrap();
    assert_eq!(settings::read(home).unwrap(), preferences);
}

#[test]
fn upgrading_an_old_table_without_settings_still_counts_as_the_first_start() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    crate::clients::sqlite::open(home)
        .unwrap()
        .execute_batch(
            "CREATE TABLE settings (
                id INTEGER PRIMARY KEY NOT NULL,
                terminal TEXT,
                host_sort TEXT NOT NULL,
                sort_reversed INTEGER NOT NULL
             );",
        )
        .unwrap();
    assert_eq!(settings::read(home).unwrap(), Preferences::default());
    assert!(!settings::saved(home).unwrap());
}

#[test]
fn settings_from_before_themes_follow_the_system() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    crate::clients::sqlite::open(home)
        .unwrap()
        .execute_batch(
            "CREATE TABLE settings (
                id INTEGER PRIMARY KEY NOT NULL,
                terminal TEXT,
                host_sort TEXT NOT NULL,
                sort_reversed INTEGER NOT NULL
             );
             INSERT INTO settings VALUES (1, 'warp', 'name', 1);",
        )
        .unwrap();
    let mut preferences = settings::read(home).unwrap();
    assert_eq!(preferences.terminal, Some(Terminal::Warp));
    assert_eq!(preferences.theme, Theme::System);
    preferences.theme = Theme::Dark;
    settings::save(home, &preferences).unwrap();
    assert_eq!(settings::read(home).unwrap(), preferences);
}
