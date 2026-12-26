use super::{
    copies::Copies,
    locations::Locations,
    types::*,
    use_cases::{
        copy::{self, BUFFER},
        create_folder, delete, list, open, rename, reveal,
    },
};
use crate::domains::connections::use_cases::unlock_key::Passphrases;
use std::{
    collections::BTreeMap,
    fs,
    os::unix::fs::{MetadataExt, PermissionsExt, symlink},
    path::{Path, PathBuf},
    process::Command,
    time::{Duration, Instant, UNIX_EPOCH},
};

/// Two folders and the locations that reach them. The remote tests swap the ids for SFTP ones.
pub(super) struct Bench {
    pub locations: Locations,
    pub copies: Copies,
    pub from: String,
    pub to: String,
    pub home: PathBuf,
    pub source: PathBuf,
    pub target: PathBuf,
    _temporary: tempfile::TempDir,
}

impl Bench {
    pub fn new() -> Self {
        let temporary = tempfile::tempdir().unwrap();
        let root = temporary.path().canonicalize().unwrap();
        let (source, target) = (root.join("source"), root.join("target"));
        fs::create_dir(&source).unwrap();
        fs::create_dir(&target).unwrap();
        let locations = Locations::default();
        let id = open::execute(&locations, &Passphrases::default(), &root, &Place::Local)
            .unwrap()
            .id;
        Self {
            locations,
            copies: Copies::default(),
            from: id.clone(),
            to: id,
            home: root,
            source,
            target,
            _temporary: temporary,
        }
    }

    pub fn copy(&self, names: &[&str], existing: Existing) -> Result<CopyResult, FileError> {
        self.copy_with(names, existing, |_| {})
    }

    pub fn copy_with(
        &self,
        names: &[&str],
        existing: Existing,
        progress: impl FnMut(Progress),
    ) -> Result<CopyResult, FileError> {
        let paths = names.iter().map(|name| text(&self.source.join(name)));
        self.copy_paths(paths.collect(), existing, progress)
    }

    fn copy_paths(
        &self,
        paths: Vec<String>,
        existing: Existing,
        progress: impl FnMut(Progress),
    ) -> Result<CopyResult, FileError> {
        let request = CopyRequest {
            id: "copy".into(),
            from: self.from.clone(),
            paths,
            to: self.to.clone(),
            folder: text(&self.target),
            existing,
        };
        copy::execute(
            &self.locations,
            &self.copies,
            &self.home,
            &request,
            progress,
        )
    }
}

fn text(path: &Path) -> String {
    path.to_str().unwrap().into()
}

fn done(copied: u64, skipped: u64) -> Result<CopyResult, FileError> {
    Ok(CopyResult::Done { copied, skipped })
}

pub(super) fn put(path: &Path, content: impl AsRef<[u8]>, mode: u32, modified: u64) {
    fs::write(path, content).unwrap();
    settle(path, mode, modified);
}

fn settle(path: &Path, mode: u32, modified: u64) {
    fs::File::open(path)
        .unwrap()
        .set_modified(UNIX_EPOCH + Duration::from_secs(modified))
        .unwrap();
    mode_of(path, mode);
}

fn mode_of(path: &Path, mode: u32) {
    fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
}

fn pipe(path: &Path) {
    assert!(Command::new("mkfifo").arg(path).status().unwrap().success());
}

/// Mode, modified time and content of everything below `root`.
fn tree(root: &Path) -> BTreeMap<String, (u32, i64, Vec<u8>)> {
    let mut found = BTreeMap::new();
    let mut pending = vec![root.to_owned()];
    while let Some(folder) = pending.pop() {
        for entry in fs::read_dir(folder).unwrap() {
            let path = entry.unwrap().path();
            let meta = fs::symlink_metadata(&path).unwrap();
            let mut facts = (meta.mode() & 0o7777, meta.mtime(), Vec::new());
            if meta.is_symlink() {
                facts = (0, 0, text(&fs::read_link(&path).unwrap()).into_bytes());
            } else if meta.is_dir() {
                pending.push(path.clone());
            } else if meta.is_file() {
                facts.2 = fs::read(&path).unwrap();
            }
            found.insert(text(path.strip_prefix(root).unwrap()), facts);
        }
    }
    found
}

pub(super) fn pattern(length: usize) -> Vec<u8> {
    (0..length).map(|at| (at * 31 % 251) as u8).collect()
}

pub(super) fn lists_a_folder(bench: &Bench) {
    let root = &bench.source;
    fs::create_dir(root.join("beta")).unwrap();
    fs::create_dir(root.join("Alpha")).unwrap();
    fs::create_dir(root.join(".config")).unwrap();
    put(&root.join("zeta.txt"), "12345", 0o640, 1_600_000_000);
    put(&root.join("Report"), "", 0o4755, 1);
    put(&root.join(".hidden"), "", 0o600, 1);
    symlink("beta", root.join("current")).unwrap();
    symlink("zeta.txt", root.join("latest")).unwrap();
    symlink("nowhere", root.join("broken")).unwrap();
    pipe(&root.join("pipe"));

    let listing = list::execute(&bench.locations, &bench.from, &text(root)).unwrap();
    assert_eq!(listing.path, text(root));
    let names: Vec<_> = listing.entries.iter().map(|e| e.name.as_str()).collect();
    assert_eq!(
        names,
        [
            ".config", "Alpha", "beta", "current", ".hidden", "broken", "latest", "pipe", "Report",
            "zeta.txt"
        ]
    );
    let entry = |name| listing.entries.iter().find(|e| e.name == name).unwrap();
    let facts = |name| {
        let entry = entry(name);
        (entry.kind, entry.folder, entry.target.as_deref())
    };
    assert_eq!(facts("beta"), (Kind::Folder, true, None));
    assert_eq!(facts("current"), (Kind::Link, true, Some("beta")));
    assert_eq!(facts("latest"), (Kind::Link, false, Some("zeta.txt")));
    assert_eq!(facts("broken"), (Kind::Link, false, Some("nowhere")));
    assert_eq!(facts("pipe"), (Kind::Other, false, None));
    let file = entry("zeta.txt");
    assert_eq!((file.size, file.modified), (5, Some(1_600_000_000)));
    assert_eq!(file.permissions, "rw-r-----");
    assert_eq!(entry("Report").permissions, "rwxr-xr-x");

    // A link to a folder opens like one.
    let linked = list::execute(&bench.locations, &bench.from, &text(&root.join("current")));
    assert!(linked.unwrap().entries.is_empty());
    for (path, expected) in [
        (text(&root.join("zeta.txt")), FileError::NotFolder),
        (text(&root.join("missing")), FileError::NotFound),
        ("source".into(), FileError::Failed),
    ] {
        let result = list::execute(&bench.locations, &bench.from, &path);
        assert_eq!(result.unwrap_err(), expected, "{path}");
    }
}

pub(super) fn copies_a_nested_folder(bench: &Bench) {
    let folder = bench.source.join("project");
    fs::create_dir_all(folder.join("deep/er")).unwrap();
    fs::create_dir(folder.join("empty")).unwrap();
    fs::create_dir(folder.join("locked")).unwrap();
    let big = pattern(BUFFER * 5 + 12_345);
    put(&folder.join("deep/er/big.bin"), &big, 0o640, 1_500_000_000);
    put(&folder.join("deep/exact"), pattern(BUFFER), 0o444, 1);
    put(&folder.join(".hidden"), "", 0o600, 1_600_000_000);
    put(&folder.join("run.sh"), "echo", 0o6755, 1_600_000_001);
    put(&folder.join("locked/file"), "kept", 0o400, 1_600_000_002);
    symlink("deep/exact", folder.join("link")).unwrap();
    symlink("/no/such/place", folder.join("dangling")).unwrap();
    symlink(".", folder.join("loop")).unwrap();
    pipe(&folder.join("pipe"));
    settle(&folder.join("locked"), 0o555, 1_600_000_003);
    settle(&folder.join("deep"), 0o1750, 1_600_000_004);
    settle(&folder, 0o711, 1_600_000_005);
    let before = tree(&bench.source);

    let mut updates = Vec::new();
    let started = Instant::now();
    let result = bench.copy_with(&["project"], Existing::Ask, |update| updates.push(update));
    let limit = started.elapsed().as_millis() / 100 + 2;

    assert_eq!(result, done(13, 1));
    assert_eq!(tree(&bench.source), before);
    let mut expected = before;
    expected.remove("project/pipe");
    for facts in expected.values_mut() {
        facts.0 &= 0o777;
    }
    assert_eq!(tree(&bench.target), expected);
    assert!(updates.len() as u128 <= limit, "{} updates", updates.len());
    assert!(updates.is_sorted_by_key(|update| update.done));
    let last = updates.last().unwrap();
    let total = (big.len() + BUFFER + 4 + 4) as u64;
    assert_eq!((last.done, last.total), (total, total));

    for root in [&bench.source, &bench.target] {
        mode_of(&root.join("project/locked"), 0o755);
    }
}

pub(super) fn settles_existing_names(bench: &Bench) {
    let (source, target) = (&bench.source, &bench.target);
    fs::create_dir_all(source.join("folder.d/sub")).unwrap();
    put(&source.join("folder.d/sub/same"), "new", 0o600, 5);
    put(&source.join("report.csv"), "new", 0o644, 5);
    put(&source.join(".profile"), "new", 0o644, 5);
    put(&source.join("fresh"), "new", 0o644, 5);
    fs::create_dir_all(target.join("folder.d/sub")).unwrap();
    put(&target.join("folder.d/sub/same"), "old", 0o400, 1);
    put(&target.join("folder.d/sub/other"), "old", 0o644, 1);
    put(&target.join("report.csv"), "old", 0o400, 1);
    put(&target.join("report 2.csv"), "old", 0o644, 1);
    symlink("missing", target.join(".profile")).unwrap();
    let names = ["folder.d", "report.csv", ".profile", "fresh"];
    let before = tree(target);
    let read = |name: &str| fs::read_to_string(target.join(name)).unwrap();

    let taken = ["folder.d", "report.csv", ".profile"].map(String::from);
    assert_eq!(
        bench.copy(&names, Existing::Ask),
        Ok(CopyResult::Ask {
            names: taken.into(),
            ssh: false,
        })
    );
    assert_eq!(tree(target), before);

    assert_eq!(bench.copy(&names, Existing::Skip), done(1, 3));
    assert_eq!(read("fresh"), "new");
    fs::remove_file(target.join("fresh")).unwrap();
    assert_eq!(tree(target).len(), before.len());

    assert_eq!(bench.copy(&names, Existing::KeepBoth), done(6, 0));
    assert_eq!(read("report 3.csv"), "new");
    assert_eq!(read(".profile 2"), "new");
    assert_eq!(read("folder.d 2/sub/same"), "new");
    assert_eq!(read("folder.d/sub/same"), "old");
    assert_eq!(read("report.csv"), "old");
    let after = tree(target).len();

    assert_eq!(bench.copy(&names, Existing::Replace), done(4, 0));
    assert_eq!(read("folder.d/sub/same"), "new");
    assert_eq!(read("folder.d/sub/other"), "old");
    assert_eq!(read("report.csv"), "new");
    assert_eq!(read(".profile"), "new");
    let replaced = tree(target);
    assert_eq!(replaced["folder.d/sub/same"].0, 0o600);
    assert!(
        fs::symlink_metadata(target.join(".profile"))
            .unwrap()
            .is_file()
    );
    // Nothing set aside or temporary stays behind.
    assert_eq!(replaced.len(), after);
}

pub(super) fn refuses_a_file_over_a_folder(bench: &Bench) {
    fs::create_dir_all(bench.source.join("item/a")).unwrap();
    put(&bench.source.join("item/b"), "new", 0o644, 5);
    fs::create_dir(bench.target.join("item")).unwrap();
    put(&bench.target.join("item/a"), "old", 0o644, 1);
    put(&bench.target.join("item/b"), "old", 0o644, 1);
    let before = tree(&bench.target);
    let result = bench.copy(&["item"], Existing::Replace);
    assert_eq!(result, Err(FileError::Failed));
    assert_eq!(tree(&bench.target), before);
}

pub(super) fn cancels_midway(bench: &Bench) {
    put(&bench.source.join("big"), pattern(BUFFER * 8), 0o644, 5);
    let stop = |update: Progress| {
        assert!(update.done < update.total);
        let partial = tree(&bench.target);
        let (_, facts) = partial
            .iter()
            .find(|(name, _)| name.contains(".sshoji-"))
            .unwrap();
        assert_eq!(facts.0, 0o600);
        bench.copies.cancel("copy");
    };
    let result = bench.copy_with(&["big"], Existing::Ask, stop);
    assert_eq!(result, Ok(CopyResult::Cancelled));
    assert!(tree(&bench.target).is_empty());

    put(&bench.target.join("big"), "old", 0o644, 1);
    let before = tree(&bench.target);
    let result = bench.copy_with(&["big"], Existing::Replace, stop);
    assert_eq!(result, Ok(CopyResult::Cancelled));
    assert_eq!(tree(&bench.target), before);
}

pub(super) fn refuses_a_read_only_folder(bench: &Bench) {
    put(&bench.source.join("file"), "new", 0o644, 5);
    fs::create_dir(bench.source.join("folder")).unwrap();
    mode_of(&bench.target, 0o555);
    for name in ["file", "folder"] {
        let result = bench.copy(&[name], Existing::Ask);
        assert_eq!(result, Err(FileError::Denied));
    }
    mode_of(&bench.target, 0o755);
    assert!(tree(&bench.target).is_empty());
}

/// Both sides of `bench` must reach the same machine.
pub(super) fn never_changes_a_source_on_the_same_machine(bench: &Bench) {
    let inner = bench.target.join("item/nested/item");
    fs::create_dir_all(&inner).unwrap();
    put(&bench.target.join("item/file"), "outer", 0o644, 1);
    put(&inner.join("file"), "inner", 0o644, 1);
    let before = tree(&bench.target);
    let copy = |path: &Path, existing| bench.copy_paths(vec![text(path)], existing, |_| {});
    let item = bench.target.join("item");
    assert_eq!(copy(&item, Existing::Replace), done(0, 1));
    assert_eq!(copy(&inner, Existing::Replace), Err(FileError::Failed));
    assert_eq!(tree(&bench.target), before);

    // A folder copied into itself contains what it held before the copy.
    let request = CopyRequest {
        id: "copy".into(),
        from: bench.from.clone(),
        paths: vec![text(&item)],
        to: bench.to.clone(),
        folder: text(&item),
        existing: Existing::Ask,
    };
    let result = copy::execute(
        &bench.locations,
        &bench.copies,
        &bench.home,
        &request,
        |_| {},
    );
    assert_eq!(result, done(5, 0));
    assert_eq!(tree(&item.join("item")).len(), 4);
}

#[test]
fn asks_before_changing_the_ssh_folder_here() {
    let ask = |names: &[&str]| {
        Ok(CopyResult::Ask {
            names: names.iter().map(|name| name.to_string()).collect(),
            ssh: true,
        })
    };
    for linked in [false, true] {
        let mut bench = Bench::new();
        let ssh = bench.home.join(".ssh");
        put(&bench.source.join("config"), "new", 0o600, 1);
        put(&bench.source.join("key"), "new", 0o600, 1);
        fs::create_dir(bench.source.join(".ssh")).unwrap();

        bench.target = bench.home.clone();
        assert_eq!(bench.copy(&[".ssh"], Existing::Ask), ask(&[]));
        assert!(!ssh.exists());

        let real = if linked {
            bench.home.join("dotfiles")
        } else {
            ssh.clone()
        };
        fs::create_dir_all(real.join("keys")).unwrap();
        if linked {
            symlink(&real, &ssh).unwrap();
        }
        assert_eq!(bench.copy(&[".ssh"], Existing::Ask), ask(&[".ssh"]));

        put(&real.join("config"), "old", 0o600, 1);
        for folder in [ssh.clone(), real.clone()] {
            bench.target = folder;
            assert_eq!(bench.copy(&["key"], Existing::Ask), ask(&[]));
            assert_eq!(
                bench.copy(&["key", "config"], Existing::Ask),
                ask(&["config"])
            );
        }
        bench.target = ssh.join("keys");
        assert_eq!(bench.copy(&["key"], Existing::Ask), ask(&[]));
        assert!(!real.join("keys/key").exists());
        assert_eq!(bench.copy(&["key"], Existing::KeepBoth), done(1, 0));

        bench.target = bench.home.clone();
        assert_eq!(bench.copy(&["key"], Existing::Ask), done(1, 0));
    }
}

#[test]
fn shows_only_items_that_exist() {
    let bench = Bench::new();
    let show = |path: &str| reveal::execute(&bench.locations, &bench.from, path);
    assert_eq!(show("source"), Err(FileError::Failed));
    assert_eq!(
        show(&text(&bench.source.join("missing"))),
        Err(FileError::NotFound)
    );
}

/// GLib reads its environment once per process, so another run of this test shows the item.
#[cfg(target_os = "linux")]
#[test]
fn opens_the_folder_when_no_file_manager_can_select_an_item() {
    const ITEM: &str = "SSHOJI_TEST_SHOWN_ITEM";

    if let Some(item) = std::env::var_os(ITEM) {
        let bench = Bench::new();
        let shown = reveal::execute(&bench.locations, &bench.from, &text(Path::new(&item)));
        let handled = std::env::var_os("XDG_DATA_HOME").is_some();
        assert_eq!(shown.is_ok(), handled);
        return;
    }

    let bench = Bench::new();
    let folder = bench.home.join("a folder");
    fs::create_dir(&folder).unwrap();
    fs::write(folder.join("item"), "").unwrap();
    let apps = bench.home.join("share/applications");
    fs::create_dir_all(&apps).unwrap();
    let (shown, opener) = (bench.home.join("shown"), bench.home.join("opener"));
    fs::write(
        &opener,
        format!("#!/bin/sh\nprintf %s \"$1\" > '{}'\n", shown.display()),
    )
    .unwrap();
    fs::set_permissions(&opener, fs::Permissions::from_mode(0o700)).unwrap();
    fs::write(
        apps.join("folders.desktop"),
        format!(
            "[Desktop Entry]\nType=Application\nName=Folders\nExec={} %f\nMimeType=inode/directory;\n",
            opener.display()
        ),
    )
    .unwrap();
    fs::write(
        apps.join("mimeapps.list"),
        "[Default Applications]\ninode/directory=folders.desktop\n",
    )
    .unwrap();

    for handled in [false, true] {
        let mut command = Command::new(std::env::current_exe().unwrap());
        command
            .args([
                "--exact",
                "domains::files::tests::opens_the_folder_when_no_file_manager_can_select_an_item",
            ])
            .env(ITEM, folder.join("item"))
            .env("HOME", &bench.source)
            .env("XDG_DATA_DIRS", &bench.source)
            .env("XDG_CONFIG_DIRS", &bench.source)
            .env("DBUS_SESSION_BUS_ADDRESS", "unix:path=/nonexistent")
            .env_remove("XDG_DATA_HOME")
            .env_remove("XDG_CONFIG_HOME");
        if handled {
            command.env("XDG_DATA_HOME", bench.home.join("share"));
        }
        let output = command.output().unwrap();
        assert!(output.status.success(), "{output:?}");
    }
    let deadline = Instant::now() + Duration::from_secs(5);
    while fs::read_to_string(&shown).unwrap_or_default() != text(&folder) {
        assert!(Instant::now() < deadline, "the folder did not open");
        std::thread::sleep(Duration::from_millis(20));
    }
}

#[test]
fn lists_folders_first_with_dotfiles_and_links() {
    lists_a_folder(&Bench::new());
}

#[test]
fn copies_a_nested_folder_with_modes_and_times() {
    copies_a_nested_folder(&Bench::new());
}

#[test]
fn asks_replaces_keeps_both_and_skips() {
    settles_existing_names(&Bench::new());
}

#[test]
fn leaves_an_item_alone_when_kinds_collide() {
    refuses_a_file_over_a_folder(&Bench::new());
}

#[test]
fn cancels_without_leaving_files() {
    cancels_midway(&Bench::new());
}

#[test]
fn denies_a_read_only_destination() {
    refuses_a_read_only_folder(&Bench::new());
}

#[test]
fn keeps_sources_when_copying_over_or_into_themselves() {
    never_changes_a_source_on_the_same_machine(&Bench::new());
}

#[test]
fn settles_two_selected_items_with_one_name() {
    for (existing, expected) in [
        (Existing::Skip, vec!["same.txt"]),
        (Existing::Replace, vec!["same.txt"]),
        (Existing::KeepBoth, vec!["same 2.txt", "same.txt"]),
    ] {
        let bench = Bench::new();
        for folder in ["a", "b"] {
            fs::create_dir(bench.source.join(folder)).unwrap();
            put(
                &bench.source.join(folder).join("same.txt"),
                folder,
                0o644,
                1,
            );
        }
        let names = ["a/same.txt", "b/same.txt"];
        assert_eq!(
            bench.copy(&names, Existing::Ask),
            Ok(CopyResult::Ask {
                names: vec!["same.txt".into()],
                ssh: false,
            })
        );
        bench.copy(&names, existing).unwrap();
        let found: Vec<_> = tree(&bench.target).into_keys().collect();
        assert_eq!(found, expected, "{existing:?}");
    }
}

#[test]
fn stopping_waits_for_a_copy_to_clean_up() {
    let bench = Bench::new();
    put(&bench.source.join("big"), pattern(BUFFER * 8), 0o644, 5);
    let (started, ready) = std::sync::mpsc::channel();
    std::thread::scope(|scope| {
        let copy = scope.spawn(|| {
            bench.copy_with(&["big"], Existing::Ask, |_| {
                started.send(()).unwrap();
                std::thread::sleep(Duration::from_millis(100));
            })
        });
        ready.recv().unwrap();
        bench.copies.stop(Duration::from_secs(5));
        assert!(tree(&bench.target).is_empty());
        assert_eq!(copy.join().unwrap(), Ok(CopyResult::Cancelled));
    });
}

#[test]
fn reports_an_unknown_or_closed_location() {
    let bench = Bench::new();
    let path = text(&bench.source);
    bench.locations.close(&bench.from);
    for id in [bench.from.as_str(), "unknown"] {
        let result = list::execute(&bench.locations, id, &path);
        assert_eq!(result.unwrap_err(), FileError::Closed);
    }
    put(&bench.source.join("file"), "", 0o644, 1);
    let result = bench.copy(&["file"], Existing::Ask);
    assert_eq!(result, Err(FileError::Closed));
}

#[test]
fn speaks_the_agreed_json() {
    use serde_json::{from_value, json, to_value};

    let place = json!({ "kind": "host", "revision": "r", "row": 3, "path": null });
    assert!(matches!(
        from_value(place),
        Ok(Place::Host {
            row: 3,
            path: None,
            ..
        })
    ));
    assert!(matches!(
        from_value(json!({ "kind": "local" })),
        Ok(Place::Local)
    ));
    assert_eq!(
        from_value::<Existing>(json!("keepBoth")).unwrap(),
        Existing::KeepBoth
    );
    for (value, expected) in [
        (
            to_value(CopyResult::Ask {
                names: vec!["a".into()],
                ssh: true,
            }),
            json!({ "status": "ask", "names": ["a"], "ssh": true }),
        ),
        (
            to_value(CopyResult::Done {
                copied: 2,
                skipped: 1,
            }),
            json!({ "status": "done", "copied": 2, "skipped": 1 }),
        ),
        (
            to_value(CopyResult::Cancelled),
            json!({ "status": "cancelled" }),
        ),
        (
            to_value(DeleteResult::Confirm { ssh: true }),
            json!({ "status": "confirm", "ssh": true }),
        ),
        (
            to_value(DeleteResult::Deleted {
                removed: 2,
                left: vec!["a".into()],
                cancelled: false,
                error: Some(FileError::Denied),
            }),
            json!({ "status": "deleted", "removed": 2, "left": ["a"], "cancelled": false, "error": "denied" }),
        ),
        (to_value(Change::Confirm), json!("confirm")),
        (to_value(Change::Done), json!("done")),
        (to_value(FileError::NotFolder), json!("notFolder")),
        (to_value(Kind::Folder), json!("folder")),
    ] {
        assert_eq!(value.unwrap(), expected);
    }
}

pub(super) fn item(folder: &Path, name: &str) -> Item {
    Item {
        folder: text(folder),
        name: name.into(),
    }
}

fn deleted(
    removed: u64,
    left: &[&str],
    error: Option<FileError>,
) -> Result<DeleteResult, FileError> {
    Ok(DeleteResult::Deleted {
        removed,
        left: left.iter().map(|&name| name.into()).collect(),
        cancelled: false,
        error,
    })
}

const CONFIRMED: Result<Change, FileError> = Ok(Change::Done);

impl Bench {
    /// The stand-in for the Trash keeps what it gets in `target`, away from the user's own Trash.
    pub fn delete(
        &self,
        items: Vec<Item>,
        confirmed: bool,
        progress: impl FnMut(Progress),
    ) -> Result<DeleteResult, FileError> {
        let request = DeleteRequest {
            id: "delete".into(),
            location: self.from.clone(),
            items,
            confirmed,
        };
        let trash = |path: &Path| {
            fs::rename(path, self.target.join(path.file_name().unwrap()))
                .map_err(|_| FileError::Trash)
        };
        delete::execute(
            &self.locations,
            &self.copies,
            &self.home,
            &request,
            trash,
            progress,
        )
    }

    fn delete_names(&self, names: &[&str]) -> Result<DeleteResult, FileError> {
        let items = names.iter().map(|name| item(&self.source, name));
        self.delete(items.collect(), true, |_| {})
    }

    fn rename(&self, item: &Item, name: &str, confirmed: bool) -> Result<Change, FileError> {
        rename::execute(
            &self.locations,
            &self.copies,
            &self.home,
            &self.from,
            item,
            name,
            confirmed,
        )
    }

    fn create_folder(&self, item: &Item, confirmed: bool) -> Result<Change, FileError> {
        create_folder::execute(&self.locations, &self.home, &self.from, item, confirmed)
    }
}

pub(super) fn renames_without_replacing(bench: &Bench) {
    let root = &bench.source;
    put(&root.join("notes"), "mine", 0o444, 1);
    put(&root.join("taken"), "theirs", 0o644, 1);
    fs::create_dir(root.join("folder")).unwrap();
    symlink("nowhere", root.join("broken")).unwrap();
    symlink("folder", root.join("link")).unwrap();
    let before = tree(root);

    for taken in ["taken", "folder", "broken", "link"] {
        let result = bench.rename(&item(root, "notes"), taken, false);
        assert_eq!(result, Err(FileError::Exists), "{taken}");
    }
    for name in ["", ".", "..", "a/b", "/tmp/a", "a\0b"] {
        let result = bench.rename(&item(root, "notes"), name, false);
        assert_eq!(result, Err(FileError::Name), "{name:?}");
        let result = bench.rename(&item(root, name), "new", false);
        assert_eq!(result, Err(FileError::Name), "{name:?}");
    }
    let result = bench.rename(&item(root, "missing"), "new", false);
    assert_eq!(result, Err(FileError::NotFound));
    assert_eq!(
        bench.rename(&item(root, "notes"), "notes", false),
        CONFIRMED
    );
    assert_eq!(tree(root), before);

    assert_eq!(
        bench.rename(&item(root, "notes"), "Notes", false),
        CONFIRMED
    );
    assert_eq!(bench.rename(&item(root, "folder"), "a b", false), CONFIRMED);
    assert_eq!(bench.rename(&item(root, "link"), "other", false), CONFIRMED);
    let names: Vec<_> = tree(root).into_keys().collect();
    assert_eq!(names, ["Notes", "a b", "broken", "other", "taken"]);
    assert_eq!(fs::read(root.join("Notes")).unwrap(), b"mine");
    assert_eq!(
        fs::read_link(root.join("other")).unwrap(),
        Path::new("folder")
    );
}

pub(super) fn creates_folders_without_replacing(bench: &Bench) {
    let root = &bench.source;
    put(&root.join("file"), "", 0o644, 1);
    symlink("nowhere", root.join("broken")).unwrap();
    fs::create_dir(root.join("usual")).unwrap();
    assert_eq!(bench.create_folder(&item(root, "new"), false), CONFIRMED);
    let mode = |name| fs::metadata(root.join(name)).unwrap().mode();
    assert_eq!(mode("new"), mode("usual"));
    for name in ["new", "file", "broken"] {
        let result = bench.create_folder(&item(root, name), false);
        assert_eq!(result, Err(FileError::Exists), "{name}");
    }
    for name in ["", ".", "..", "a/b", "a\0b"] {
        let result = bench.create_folder(&item(root, name), false);
        assert_eq!(result, Err(FileError::Name), "{name:?}");
    }
    let result = bench.create_folder(&item(&root.join("missing"), "new"), false);
    assert_eq!(result, Err(FileError::NotFound));
    let relative = item(Path::new("source"), "new");
    assert_eq!(
        bench.create_folder(&relative, false),
        Err(FileError::Failed)
    );

    mode_of(root, 0o555);
    let created = bench.create_folder(&item(root, "denied"), false);
    let renamed = bench.rename(&item(root, "file"), "denied", false);
    mode_of(root, 0o755);
    assert_eq!(created, Err(FileError::Denied));
    assert!(renamed.is_err());
    assert!(root.join("file").exists());
}

/// `home` is where the location starts: the user's folder here or on the host.
pub(super) fn refuses_the_home_folder(bench: &Bench, home: &Path) {
    let link = bench.source.join("way-home");
    symlink(home, &link).unwrap();
    let parent = home.parent().unwrap();
    let name = home.file_name().unwrap().to_str().unwrap();
    let above = parent.file_name().unwrap().to_str().unwrap();
    for protected in [
        item(parent, name),
        item(parent.parent().unwrap(), above),
        item(&bench.source.join("way-home").join(".."), name),
    ] {
        for confirmed in [false, true] {
            let result = bench.delete(
                vec![
                    item(&bench.source, "way-home"),
                    item(protected.folder.as_ref(), &protected.name),
                ],
                confirmed,
                |_| {},
            );
            assert_eq!(result, Err(FileError::Protected));
        }
        let result = bench.rename(&protected, "elsewhere", true);
        assert_eq!(result, Err(FileError::Protected));
    }
    for (folder, name) in [
        ("/", ""),
        ("/", "."),
        ("/", ".."),
        ("/", "/"),
        ("/usr", ".."),
    ] {
        let result = bench.delete(vec![item(Path::new(folder), name)], true, |_| {});
        assert_eq!(result, Err(FileError::Name), "{folder} {name}");
    }
    assert!(home.exists());

    // The link is an item of its own, so only the link goes.
    assert!(matches!(
        bench.delete_names(&["way-home"]),
        Ok(DeleteResult::Deleted { removed: 1, .. })
    ));
    assert!(link.symlink_metadata().is_err());
    assert!(home.exists());
}

pub(super) fn deletes_for_good_without_following_links(bench: &Bench) {
    let root = &bench.source;
    let outside = &bench.target;
    put(&outside.join("kept"), "kept", 0o644, 1);
    fs::create_dir_all(root.join("project/deep")).unwrap();
    put(&root.join("project/deep/read-only"), "", 0o444, 1);
    put(&root.join("project/a b"), "", 0o644, 1);
    symlink(outside, root.join("project/link")).unwrap();
    symlink("nowhere", root.join("project/deep/broken")).unwrap();
    pipe(&root.join("project/pipe"));
    symlink(outside, root.join("link")).unwrap();
    put(&root.join("file"), "", 0o644, 1);
    put(&root.join("other"), "", 0o644, 1);

    let items = || {
        ["project", "link", "file"]
            .map(|name| item(root, name))
            .into()
    };
    let before = tree(root);
    let asked = bench.delete(items(), false, |_| panic!("nothing runs before the answer"));
    assert_eq!(asked, Ok(DeleteResult::Confirm { ssh: false }));
    assert_eq!(tree(root), before);

    let mut seen = Vec::new();
    let result = bench.delete(items(), true, |update| seen.push(update));
    assert_eq!(result, deleted(9, &[], None));
    assert_eq!((seen[0].done, seen[0].total), (0, 9));
    assert_eq!(tree(root).into_keys().collect::<Vec<_>>(), ["other"]);
    assert_eq!(tree(outside).into_keys().collect::<Vec<_>>(), ["kept"]);
    assert_eq!(bench.delete_names(&["file"]), deleted(0, &[], None));

    // An item listed through a linked folder is the real one.
    let through = root.join("way");
    symlink(outside, &through).unwrap();
    let result = bench.delete(vec![item(&through, "kept")], true, |_| {});
    assert_eq!(result, deleted(1, &[], None));
    assert!(through.symlink_metadata().is_ok());
    assert!(tree(outside).is_empty());
}

pub(super) fn deletes_the_rest_when_an_item_is_already_gone(bench: &Bench) {
    let root = &bench.source;
    put(&root.join("first"), "", 0o644, 1);
    put(&root.join("last"), "", 0o644, 1);
    let items = || {
        vec![
            item(root, "first"),
            item(root, "gone"),
            item(&root.join("gone"), "inside"),
            item(root, "last"),
        ]
    };
    let asked = bench.delete(items(), false, |_| {});
    assert_eq!(asked, Ok(DeleteResult::Confirm { ssh: false }));
    assert_eq!(bench.delete(items(), true, |_| {}), deleted(2, &[], None));
    assert!(tree(root).is_empty());
}

pub(super) fn reports_what_it_could_not_delete(bench: &Bench) {
    let root = &bench.source;
    for folder in ["locked", "hidden", "open"] {
        fs::create_dir_all(root.join(folder).join("inner")).unwrap();
        put(&root.join(folder).join("inner/file"), "", 0o644, 1);
        put(&root.join(folder).join("beside"), "", 0o644, 1);
    }
    mode_of(&root.join("locked/inner"), 0o555);
    mode_of(&root.join("hidden/inner"), 0o000);
    let result = bench.delete_names(&["locked", "hidden", "open"]);
    mode_of(&root.join("locked/inner"), 0o755);
    mode_of(&root.join("hidden/inner"), 0o755);
    assert_eq!(
        result,
        deleted(6, &["locked", "hidden"], Some(FileError::Denied))
    );
    let names: Vec<_> = tree(root).into_keys().collect();
    assert_eq!(
        names,
        [
            "hidden",
            "hidden/inner",
            "hidden/inner/file",
            "locked",
            "locked/inner",
            "locked/inner/file"
        ]
    );
}

pub(super) fn stops_deleting_midway(bench: &Bench) {
    let root = &bench.source;
    fs::create_dir(root.join("many")).unwrap();
    for at in 0..5 {
        put(&root.join(format!("many/{at}")), "", 0o644, 1);
    }
    put(&root.join("next"), "", 0o644, 1);
    let items = ["many", "next"].map(|name| item(root, name)).into();
    let result = bench.delete(items, true, |_| bench.copies.cancel("delete"));
    assert_eq!(
        result,
        Ok(DeleteResult::Deleted {
            removed: 1,
            left: vec!["many".into(), "next".into()],
            cancelled: true,
            error: None,
        })
    );
    assert_eq!(fs::read_dir(root.join("many")).unwrap().count(), 4);
    assert!(root.join("next").exists());
}

pub(super) fn never_deletes_through_a_folder_that_became_a_link(bench: &Bench) {
    let (root, outside) = (&bench.source, &bench.target);
    for base in [&root.join("project"), outside] {
        fs::create_dir_all(base.join("deep")).unwrap();
        put(&base.join("deep/file"), "", 0o644, 1);
    }
    let before = tree(outside);
    let mut swapped = false;
    let result = bench.delete(vec![item(root, "project")], true, |_| {
        if !swapped {
            swapped = true;
            fs::rename(root.join("project"), root.join("moved")).unwrap();
            symlink(outside, root.join("project")).unwrap();
        }
    });
    assert_eq!(result, deleted(0, &["project"], Some(FileError::Failed)));
    assert_eq!(tree(outside), before);
    assert!(root.join("moved/deep/file").exists());
}

#[test]
fn renames_here() {
    renames_without_replacing(&Bench::new());
}

#[test]
fn creates_folders_here() {
    creates_folders_without_replacing(&Bench::new());
}

#[test]
fn refuses_the_home_folder_here() {
    let bench = Bench::new();
    refuses_the_home_folder(&bench, &bench.home);

    // A home folder that is reached through a link is protected at both ends.
    let mut bench = Bench::new();
    let real = bench.home.join("real");
    fs::create_dir(&real).unwrap();
    let link = bench.home.join("link");
    symlink(&real, &link).unwrap();
    let root = std::mem::replace(&mut bench.home, link);
    for name in ["real", "link"] {
        let result = bench.delete(vec![item(&root, name)], true, |_| {});
        assert_eq!(result, Err(FileError::Protected), "{name}");
    }
}

#[cfg(target_os = "macos")]
#[test]
fn protects_the_home_folder_under_another_case() {
    let mut bench = Bench::new();
    let home = bench.home.join("home");
    fs::create_dir(&home).unwrap();
    let root = std::mem::replace(&mut bench.home, home);
    if root.join("HOME").exists() {
        let result = bench.delete(vec![item(&root, "HOME")], true, |_| {});
        assert_eq!(result, Err(FileError::Protected));
    }
}

#[test]
fn deletes_the_rest_when_an_item_is_already_gone_here() {
    deletes_the_rest_when_an_item_is_already_gone(&Bench::new());
}

#[test]
fn moves_whole_items_to_the_trash_here() {
    let bench = Bench::new();
    let root = &bench.source;
    let outside = bench.home.join("outside");
    fs::create_dir(&outside).unwrap();
    put(&outside.join("kept"), "", 0o644, 1);
    fs::create_dir(root.join("project")).unwrap();
    put(&root.join("project/read-only"), "text", 0o444, 1);
    symlink(&outside, root.join("link")).unwrap();
    put(&root.join("stuck"), "", 0o644, 1);
    fs::create_dir(bench.target.join("stuck")).unwrap();

    let mut totals = Vec::new();
    let items = ["project", "stuck", "link"]
        .map(|name| item(root, name))
        .into();
    let result = bench.delete(items, true, |update| totals.push(update.total));
    assert_eq!(result, deleted(2, &["stuck"], Some(FileError::Trash)));
    assert_eq!(totals, [3]);
    assert_eq!(tree(root).into_keys().collect::<Vec<_>>(), ["stuck"]);
    assert_eq!(
        fs::read(bench.target.join("project/read-only")).unwrap(),
        b"text"
    );
    assert_eq!(fs::read_link(bench.target.join("link")).unwrap(), outside);
    assert!(outside.join("kept").exists());
}

#[test]
fn asks_before_managing_the_ssh_folder_here() {
    let bench = Bench::new();
    let ssh = bench.home.join(".ssh");
    let confirm = Ok(Change::Confirm);
    assert_eq!(
        bench.create_folder(&item(&bench.home, ".ssh"), false),
        confirm
    );
    assert!(!ssh.exists());
    assert_eq!(
        bench.create_folder(&item(&bench.home, ".ssh"), true),
        CONFIRMED
    );

    put(&ssh.join("config"), "", 0o600, 1);
    symlink(&ssh, bench.source.join("link")).unwrap();
    for folder in [&ssh, &bench.source.join("link")] {
        let config = item(folder, "config");
        assert_eq!(bench.create_folder(&item(folder, "new"), false), confirm);
        assert_eq!(bench.rename(&config, "old", false), confirm);
        let asked = bench.delete(vec![config], false, |_| {});
        assert_eq!(asked, Ok(DeleteResult::Confirm { ssh: true }));
    }
    put(&bench.home.join("file"), "", 0o600, 1);
    let folder = item(&bench.home, ".ssh");
    assert_eq!(bench.rename(&folder, "old", false), confirm);
    let asked = bench.delete(vec![item(&bench.home, "file"), folder], false, |_| {});
    assert_eq!(asked, Ok(DeleteResult::Confirm { ssh: true }));
    let link = vec![item(&bench.source, "link")];
    assert_eq!(
        bench.delete(link, false, |_| {}),
        Ok(DeleteResult::Confirm { ssh: false })
    );
    assert_eq!(tree(&ssh).into_keys().collect::<Vec<_>>(), ["config"]);

    assert_eq!(bench.rename(&item(&ssh, "config"), "old", true), CONFIRMED);
    // Giving an item this name makes it the SSH folder.
    fs::remove_dir_all(&ssh).unwrap();
    fs::create_dir(bench.home.join("backup")).unwrap();
    let backup = item(&bench.home, "backup");
    assert_eq!(bench.rename(&backup, ".ssh", false), confirm);
}

#[test]
fn keeps_changes_and_copies_of_one_place_apart() {
    let bench = Bench::new();
    let file = || item(&bench.source, "file");
    put(&bench.source.join("file"), "", 0o644, 1);
    let host = Some("192.0.2.1:22");

    let copy = bench.copies.start("running", [host, None]).unwrap();
    assert_eq!(
        bench.delete(vec![file()], true, |_| {}),
        Err(FileError::Busy)
    );
    assert_eq!(bench.rename(&file(), "new", true), Err(FileError::Busy));
    assert!(bench.copies.start("copy", [None, None]).is_ok());
    drop(copy);

    let elsewhere = bench.copies.start("running", [host, host]).unwrap();
    assert_eq!(bench.rename(&file(), "new", true), CONFIRMED);
    drop(elsewhere);

    let result = bench.delete(vec![item(&bench.source, "new")], true, |_| {
        assert_eq!(bench.copy(&["new"], Existing::Ask), Err(FileError::Busy));
    });
    assert_eq!(result, deleted(1, &[], None));
}
