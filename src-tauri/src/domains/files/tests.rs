use super::{
    copies::Copies,
    locations::Locations,
    types::*,
    use_cases::{
        copy::{self, BUFFER},
        list, open, reveal,
    },
};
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
        let id = open::execute(&locations, &root, &Place::Local).unwrap().id;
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
            .find(|(name, _)| name.contains(".sshui-"))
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
        (to_value(FileError::NotFolder), json!("notFolder")),
        (to_value(Kind::Folder), json!("folder")),
    ] {
        assert_eq!(value.unwrap(), expected);
    }
}
