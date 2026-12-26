#![cfg(any(target_os = "macos", target_os = "linux"))]

use std::fs::{self, Permissions};
use std::os::unix::fs::{PermissionsExt, symlink};
use std::path::PathBuf;

use tempfile::TempDir;

use super::types::{BlockSession, DiffKind, EditError, HostDraft, HostPreview, SaveResult};
use super::use_cases::{preview, preview::Reviews, read, save};
use crate::domains::workspace::types::{Action, Change, Machine, SavedVersion, Workspace};
use crate::domains::workspace::use_cases::{organize, versions};

const CONFIG: &str =
    "# mine\nHost work\n  HostName one.example\n\nHost other\n  HostName two.example";

/// A temporary home whose saves go through the same preview and approval as the app.
struct Desk {
    temp: TempDir,
    reviews: Reviews,
}

impl Desk {
    fn empty() -> Self {
        let temp = tempfile::tempdir().unwrap();
        fs::set_permissions(temp.path(), Permissions::from_mode(0o700)).unwrap();
        Self {
            temp,
            reviews: Reviews::default(),
        }
    }

    fn new(config: &str) -> Self {
        let desk = Self::empty();
        fs::create_dir(desk.ssh("")).unwrap();
        fs::set_permissions(desk.ssh(""), Permissions::from_mode(0o700)).unwrap();
        desk.write("config", config);
        desk
    }

    fn home(&self) -> PathBuf {
        self.temp.path().to_owned()
    }

    fn data(&self) -> PathBuf {
        self.home().join("data")
    }

    fn ssh(&self, name: &str) -> PathBuf {
        self.home().join(".ssh").join(name)
    }

    fn write(&self, name: &str, text: &str) {
        fs::write(self.ssh(name), text).unwrap();
        fs::set_permissions(self.ssh(name), Permissions::from_mode(0o600)).unwrap();
    }

    fn config(&self) -> String {
        fs::read_to_string(self.ssh("config")).unwrap()
    }

    fn row(&self, alias: &str) -> usize {
        let report = read::execute(&self.home());
        report
            .blocks
            .iter()
            .position(|block| block.aliases.iter().any(|name| name == alias))
            .unwrap()
    }

    fn session(&self, row: Option<usize>, draft: Option<HostDraft>) -> BlockSession {
        BlockSession {
            revision: read::execute(&self.home()).revision,
            row,
            text: None,
            draft,
        }
    }

    fn approve(&self, preview: &HostPreview) -> Result<SaveResult, EditError> {
        save::execute(&self.home(), Some(&self.data()), &self.reviews, &preview.id)
    }

    /// Save a host under `alias`. `from` is the host to change, or None to add one.
    fn save(&self, from: Option<&str>, alias: &str, destination: &str) -> SaveResult {
        let draft = HostDraft {
            alias: alias.into(),
            destination: destination.into(),
            user: String::new(),
            port: String::new(),
            identities: Vec::new(),
        };
        let session = self.session(from.map(|alias| self.row(alias)), Some(draft));
        let preview = preview::execute(&self.home(), &self.reviews, session).unwrap();
        self.approve(&preview).unwrap()
    }

    fn delete(&self, aliases: &[&str]) -> SaveResult {
        let rows: Vec<_> = aliases.iter().map(|alias| self.row(alias)).collect();
        let revision = read::execute(&self.home()).revision;
        let preview = preview::delete(&self.home(), &self.reviews, &revision, &rows).unwrap();
        self.approve(&preview).unwrap()
    }

    fn review(&self, version: i64) -> Result<HostPreview, EditError> {
        preview::restore(&self.home(), Some(&self.data()), &self.reviews, version)
    }

    fn undo(&self, saved: &SaveResult) -> SaveResult {
        self.approve(&self.review(saved.version).unwrap()).unwrap()
    }

    fn versions(&self) -> Vec<SavedVersion> {
        versions::list(&self.data()).unwrap()
    }

    fn act(&self, action: Action) -> Workspace {
        let report = read::execute(&self.home());
        organize::execute(&self.data(), &report, action).unwrap()
    }

    fn workspace(&self) -> Workspace {
        self.act(Action::Read)
    }

    fn machine(&self, alias: &str) -> Machine {
        let attached = |machine: &Machine| machine.attached && machine.alias == alias;
        let machines = self.workspace().machines;
        machines.into_iter().find(attached).unwrap()
    }

    /// Give a host a note, an icon, a group, a star and a forward.
    fn organize(&self, alias: &str, port: i64) {
        let id = self.machine(alias).id;
        let view = self.act(Action::SaveGroup {
            id: None,
            name: format!("{alias} group"),
            color: None,
            icon: None,
            hosts: None,
            keys: None,
        });
        let name = format!("{alias} group");
        let group = view.groups.iter().find(|group| group.name == name);
        self.act(Action::UpdateMachine {
            id: id.clone(),
            description: format!("{alias} description"),
            icon: "server".into(),
            color: Some("violet".into()),
            groups: vec![group.unwrap().id.clone()],
        });
        self.act(Action::SaveAnnotation {
            id: id.clone(),
            number: None,
            text: format!("{alias} note"),
        });
        self.act(Action::SetFavorite {
            ids: vec![id.clone()],
            favorite: true,
        });
        self.act(Action::SaveForward {
            id,
            previous: None,
            listen_port: port,
            target_host: "localhost".into(),
            target_port: 80,
            label: alias.into(),
            open_to_network: false,
        });
    }

    fn assert_organized(&self, alias: &str, original: &str) {
        let machine = self.machine(alias);
        assert_eq!(machine.description, format!("{original} description"));
        assert_eq!(machine.icon, "server");
        assert_eq!(machine.color, "violet");
        assert_eq!(machine.groups.len(), 1);
        assert_eq!(machine.annotations[0].text, format!("{original} note"));
        assert_eq!(machine.forwards[0].label, original);
        assert!(machine.favorite);
    }

    fn detached(&self) -> usize {
        let machines = self.workspace().machines;
        machines.iter().filter(|machine| !machine.attached).count()
    }
}

#[test]
fn undoing_an_edit_restores_every_byte_and_can_be_undone() {
    let desk = Desk::new(CONFIG);
    desk.organize("work", 8080);
    let saved = desk.save(Some("work"), "work", "changed.example");
    let edited = desk.config();
    assert_ne!(edited, CONFIG);

    let review = desk.review(saved.version).unwrap();
    assert_eq!(review.file, "~/.ssh/config");
    assert_eq!(review.diff.len(), 2);
    assert!(!review.changed && !review.removes_file);
    assert_eq!(desk.config(), edited, "a review must not write");

    let undone = desk.approve(&review).unwrap();
    assert_eq!(desk.config(), CONFIG);
    desk.assert_organized("work", "work");

    let copy = undone.backup.clone().unwrap().replacen('~', ".", 1);
    assert_eq!(fs::read_to_string(desk.home().join(copy)).unwrap(), edited);

    desk.undo(&undone);
    assert_eq!(desk.config(), edited);
    desk.assert_organized("work", "work");
}

#[test]
fn undoing_a_rename_returns_details_to_the_old_name() {
    let desk = Desk::new(CONFIG);
    desk.organize("work", 8080);
    let saved = desk.save(Some("work"), "office", "one.example");
    let renamed = desk.config();
    desk.assert_organized("office", "work");

    let undone = desk.undo(&saved);
    assert!(!undone.workspace_pending);
    assert_eq!(desk.config(), CONFIG);
    desk.assert_organized("work", "work");

    desk.undo(&undone);
    assert_eq!(desk.config(), renamed);
    desk.assert_organized("office", "work");
    assert_eq!(desk.detached(), 0);
}

#[test]
fn undoing_a_deletion_reattaches_the_details_it_left_behind() {
    let desk = Desk::new(CONFIG);
    desk.organize("work", 8080);
    let id = desk.machine("work").id;
    let saved = desk.delete(&["work"]);
    assert_eq!(desk.detached(), 1);

    let undone = desk.undo(&saved);
    assert_eq!(desk.config(), CONFIG);
    desk.assert_organized("work", "work");
    assert_eq!(desk.machine("work").id, id);
    assert_eq!(desk.detached(), 0);

    desk.undo(&undone);
    assert!(!desk.config().contains("Host work"));
    assert_eq!(desk.detached(), 1);
}

#[test]
fn one_undo_brings_back_every_host_deleted_together() {
    let before = "Host a\n  User a\nHost b\n  User b\nHost c\n  User c\nHost d\n  User d\n";
    let desk = Desk::new(before);
    desk.organize("a", 8080);
    desk.organize("c", 9090);

    let saved = desk.delete(&["c", "a", "d", "b"]);
    assert!(!desk.config().contains("Host"));
    assert_eq!(desk.detached(), 2);
    let versions = desk.versions();
    assert_eq!(versions.len(), 1);
    assert_eq!(versions[0].alias, "a, b, c +1");

    desk.undo(&saved);
    assert_eq!(desk.config(), before);
    desk.assert_organized("a", "a");
    desk.assert_organized("c", "c");
    assert_eq!(desk.detached(), 0);
}

#[test]
fn a_deleted_host_with_only_a_star_gets_it_back() {
    let desk = Desk::new(CONFIG);
    let id = desk.machine("work").id;
    desk.act(Action::SetFavorite {
        ids: vec![id],
        favorite: true,
    });
    let saved = desk.delete(&["work"]);
    assert_eq!(desk.detached(), 0);

    desk.undo(&saved);
    assert!(desk.machine("work").favorite);
}

#[test]
fn undoing_a_new_host_keeps_its_details_for_the_next_undo() {
    let desk = Desk::new(CONFIG);
    let saved = desk.save(None, "extra", "three.example");
    desk.organize("extra", 9090);

    let undone = desk.undo(&saved);
    assert_eq!(desk.config(), CONFIG);
    assert_eq!(desk.detached(), 1);

    desk.undo(&undone);
    desk.assert_organized("extra", "extra");
}

#[test]
fn undoing_the_save_that_created_the_config_removes_it() {
    let desk = Desk::empty();
    let saved = desk.save(None, "first", "one.example");
    let created = desk.config();
    assert_eq!(saved.backup, None);

    let review = desk.review(saved.version).unwrap();
    assert!(review.removes_file);
    assert!(review.diff.iter().all(|line| line.kind == DiffKind::Remove));
    let undone = desk.approve(&review).unwrap();
    assert!(!desk.ssh("config").exists());

    desk.undo(&undone);
    assert_eq!(desk.config(), created);
}

#[test]
fn an_included_file_is_restored_in_place() {
    let desk = Desk::new("Include work.conf\n\nHost other\n  HostName two.example\n");
    desk.write("work.conf", CONFIG.split("\n\n").next().unwrap());
    let main = desk.config();
    let before = fs::read_to_string(desk.ssh("work.conf")).unwrap();
    desk.organize("work", 8080);
    let saved = desk.save(Some("work"), "office", "one.example");
    assert_eq!(desk.versions()[0].file, "~/.ssh/work.conf");

    desk.undo(&saved);
    assert_eq!(fs::read_to_string(desk.ssh("work.conf")).unwrap(), before);
    assert_eq!(desk.config(), main);
    desk.assert_organized("work", "work");

    // A file the configuration no longer includes is not written.
    desk.write("config", "Host other\n");
    assert_eq!(desk.review(saved.version).err(), Some(EditError::ReadOnly));
}

#[test]
fn outside_changes_show_in_the_diff_and_cancel_an_open_review() {
    let desk = Desk::new(CONFIG);
    let saved = desk.save(Some("work"), "work", "changed.example");
    let outside = format!("{}\n\nHost outside\n", desk.config());
    desk.write("config", &outside);

    let review = desk.review(saved.version).unwrap();
    assert!(review.changed);
    assert!(
        review
            .diff
            .iter()
            .any(|line| line.kind == DiffKind::Remove && line.text == "Host outside")
    );

    let newer = format!("{outside}  User late\n");
    desk.write("config", &newer);
    assert_eq!(desk.approve(&review).err(), Some(EditError::Stale));
    assert_eq!(desk.config(), newer);
    assert_eq!(desk.versions().len(), 1);

    let review = desk.review(saved.version).unwrap();
    let undone = desk.approve(&review).unwrap();
    assert_eq!(desk.config(), CONFIG);
    desk.undo(&undone);
    assert_eq!(desk.config(), newer);
}

#[test]
fn line_ending_changes_are_visible_before_they_are_undone() {
    let desk = Desk::new(CONFIG);
    let saved = desk.save(Some("work"), "work", "changed.example");
    desk.write("config", &CONFIG.replace('\n', "\r\n"));

    let review = desk.review(saved.version).unwrap();
    assert_eq!(review.diff[0].text, "# mine␍␊");
    assert!(review.diff.iter().any(|line| line.text == "# mine␊"));
    desk.approve(&review).unwrap();
    assert_eq!(desk.config(), CONFIG);

    desk.write("config", &format!("{CONFIG}\n"));
    let review = desk.review(saved.version).unwrap();
    assert_eq!(review.diff.len(), 2);
    assert_eq!(review.diff[0].text, "  HostName two.example␊");

    desk.write("config", CONFIG);
    assert_eq!(desk.review(saved.version).err(), Some(EditError::NoChanges));
}

#[test]
fn an_older_version_survives_a_restart_and_returns_details_to_every_host() {
    let desk = Desk::new(CONFIG);
    desk.organize("work", 8080);
    desk.organize("other", 9090);
    // The two hosts trade names, then one of them goes.
    desk.save(Some("work"), "spare", "one.example");
    desk.save(Some("other"), "work", "two.example");
    desk.save(Some("spare"), "other", "one.example");
    desk.assert_organized("other", "work");
    desk.delete(&["work"]);

    let versions = desk.versions();
    let changes: Vec<_> = versions
        .iter()
        .map(|version| (version.change, version.alias.as_str()))
        .collect();
    assert_eq!(
        changes,
        [
            (Change::Delete, "work"),
            (Change::Rename, "spare"),
            (Change::Rename, "other"),
            (Change::Rename, "work"),
        ]
    );

    // A new process has no review state, only the files and the database.
    let desk = Desk {
        reviews: Reviews::default(),
        ..desk
    };
    let review = desk.review(versions[3].id).unwrap();
    assert!(review.changed);
    let undone = desk.approve(&review).unwrap();
    assert_eq!(desk.config(), CONFIG);
    desk.assert_organized("work", "work");
    desk.assert_organized("other", "other");
    assert_eq!(desk.detached(), 0);

    desk.undo(&undone);
    desk.assert_organized("other", "work");
    assert_eq!(desk.detached(), 1);
}

#[test]
fn undoing_an_edit_keeps_details_reassigned_since() {
    let desk = Desk::new(CONFIG);
    desk.organize("work", 8080);
    desk.delete(&["work"]);
    let saved = desk.save(Some("other"), "other", "changed.example");
    let machines = desk.workspace().machines;
    let id = |attached| {
        let machine = machines.iter().find(|machine| machine.attached == attached);
        machine.unwrap().id.clone()
    };
    desk.act(Action::ReassignMachine {
        id: id(false),
        target: id(true),
    });

    desk.undo(&saved);
    desk.assert_organized("other", "work");
}

#[test]
fn an_interrupted_restore_finishes_on_the_next_read() {
    let desk = Desk::new(CONFIG);
    desk.organize("work", 8080);
    let saved = desk.save(Some("work"), "office", "one.example");
    let renamed = desk.config();
    let restore = || {
        let version = versions::NewVersion {
            file: "~/.ssh/config",
            alias: "work",
            change: Change::Restore,
            after: CONFIG,
            restores: Some(saved.version),
        };
        versions::record(&desk.data(), &version, None).unwrap()
    };

    // The app stopped before the file was replaced.
    restore();
    desk.assert_organized("office", "work");
    // A later identical file must not trigger the abandoned restore.
    desk.write("config", CONFIG);
    assert_eq!(desk.machine("work").description, "");
    assert_eq!(desk.detached(), 1);

    // The app stopped after the file was replaced.
    desk.write("config", &renamed);
    restore();
    desk.write("config", CONFIG);
    desk.assert_organized("work", "work");
}

#[test]
fn unsafe_or_missing_backups_are_refused() {
    let desk = Desk::new(CONFIG);
    let saved = desk.save(Some("work"), "work", "changed.example");
    let edited = desk.config();
    let label = saved.backup.as_deref().unwrap();
    let copy = desk.home().join(label.strip_prefix("~/").unwrap());
    let refused = || {
        assert_eq!(
            desk.review(saved.version).err(),
            Some(EditError::BackupUnavailable)
        );
        assert_eq!(desk.config(), edited);
    };

    fs::set_permissions(&copy, Permissions::from_mode(0o644)).unwrap();
    refused();
    fs::set_permissions(&copy, Permissions::from_mode(0o600)).unwrap();

    let folder = copy.parent().unwrap();
    fs::set_permissions(folder, Permissions::from_mode(0o755)).unwrap();
    refused();
    fs::set_permissions(folder, Permissions::from_mode(0o700)).unwrap();

    let outside = desk.home().join("outside");
    fs::hard_link(&copy, &outside).unwrap();
    refused();
    fs::remove_file(&copy).unwrap();
    symlink(&outside, &copy).unwrap();
    refused();
    fs::remove_file(&copy).unwrap();
    refused();

    let key = ["-----BEGIN OPENSSH ", "PRIVATE KEY-----"].concat();
    fs::write(&copy, key).unwrap();
    fs::set_permissions(&copy, Permissions::from_mode(0o600)).unwrap();
    refused();

    assert_eq!(
        desk.review(saved.version + 1).err(),
        Some(EditError::BackupUnavailable)
    );
}

#[test]
fn a_reused_backup_name_drops_the_version_it_replaced() {
    let desk = Desk::new(CONFIG);
    let first = desk.save(Some("work"), "work", "a.example");
    let label = first.backup.as_deref().unwrap();
    fs::remove_file(desk.home().join(label.strip_prefix("~/").unwrap())).unwrap();
    let second = desk.save(Some("work"), "work", "b.example");
    assert_eq!(first.backup, second.backup);

    let ids: Vec<_> = desk.versions().iter().map(|version| version.id).collect();
    assert_eq!(ids, [second.version]);
    assert_ne!(first.version, second.version);
}

#[test]
fn a_version_that_would_leave_the_config_unreadable_is_refused() {
    let desk = Desk::new("Include extra.conf\nHost work\n  HostName one.example\n");
    desk.write("extra.conf", "Host extra\n");
    let saved = desk.save(Some("work"), "work", "changed.example");
    desk.write("config", "Host work\n");
    fs::remove_file(desk.ssh("extra.conf")).unwrap();
    symlink("elsewhere", desk.ssh("extra.conf")).unwrap();
    assert_eq!(
        desk.review(saved.version).err(),
        Some(EditError::Incomplete)
    );

    // An incomplete configuration blocks a restore, as it blocks any other save.
    desk.write("config", "Include extra.conf\nHost work\n");
    assert_eq!(desk.review(saved.version).err(), Some(EditError::ReadOnly));
}

#[test]
fn only_the_newest_versions_stay_listed_and_no_backup_is_deleted() {
    let desk = Desk::new(CONFIG);
    let saved = desk.save(Some("work"), "work", "a.example");
    let label = saved.backup.as_deref().unwrap();
    let copy = desk.home().join(label.strip_prefix("~/").unwrap());
    let version = versions::NewVersion {
        file: "~/.ssh/config",
        alias: "work",
        change: Change::Edit,
        after: "",
        restores: None,
    };
    for _ in 0..100 {
        versions::record(&desk.data(), &version, None).unwrap();
    }
    assert_eq!(desk.versions().len(), 100);
    assert_eq!(
        desk.review(saved.version).err(),
        Some(EditError::BackupUnavailable)
    );
    assert!(copy.exists());
}

#[test]
fn restoring_the_oldest_listed_version_still_returns_its_details() {
    let desk = Desk::new(CONFIG);
    desk.organize("work", 8080);
    let deleted = desk.delete(&["work"]);
    let version = versions::NewVersion {
        file: "~/.ssh/config",
        alias: "work",
        change: Change::Edit,
        after: "",
        restores: None,
    };
    for _ in 0..99 {
        versions::record(&desk.data(), &version, None).unwrap();
    }
    desk.undo(&deleted);
    assert_eq!(desk.config(), CONFIG);
    desk.assert_organized("work", "work");
}
