use super::{
    disk::remote::Remote,
    tests::*,
    types::*,
    use_cases::{copy::BUFFER, list, open, reveal},
};
use crate::domains::{
    connections::{
        Outcome,
        fixture::{Loopback, lock},
        planner, transport,
        use_cases::unlock_key::{self, Passphrases},
    },
    hosts::use_cases::read,
};
use std::{
    fs,
    sync::{Arc, mpsc},
    time::{Duration, Instant},
};

fn connect(bench: &Bench, server: &Loopback) -> String {
    let place = Place::Host {
        revision: read::execute(&server.home).revision,
        row: 0,
        path: None,
    };
    let opened = open::execute(
        &bench.locations,
        &Passphrases::default(),
        &server.home,
        &place,
    )
    .unwrap();
    assert_eq!(opened.home, server.remote.to_str().unwrap());
    opened.id
}

/// The same scenario from this computer to a host, back, and between two hosts.
fn each_way(server: &Loopback, scenario: fn(&Bench)) {
    for (from, to) in [(false, true), (true, false), (true, true)] {
        let mut bench = Bench::new();
        if from {
            bench.from = connect(&bench, server);
        }
        if to {
            bench.to = connect(&bench, server);
        }
        scenario(&bench);
    }
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn follows_the_copy_rules_over_sftp() {
    let server = Loopback::start(10);
    let mut bench = Bench::new();
    bench.from = connect(&bench, &server);
    lists_a_folder(&bench);
    for scenario in [
        copies_a_nested_folder,
        settles_existing_names,
        refuses_a_file_over_a_folder,
        cancels_midway,
        refuses_a_read_only_folder,
    ] {
        each_way(&server, scenario);
    }
    // One location on both sides, then two sessions with the same server.
    let mut bench = Bench::new();
    bench.from = connect(&bench, &server);
    bench.to = bench.from.clone();
    never_changes_a_source_on_the_same_machine(&bench);
    let mut bench = Bench::new();
    bench.from = connect(&bench, &server);
    bench.to = bench.from.clone();
    copies_a_nested_folder(&bench);
    let mut bench = Bench::new();
    bench.from = connect(&bench, &server);
    bench.to = connect(&bench, &server);
    never_changes_a_source_on_the_same_machine(&bench);
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn refuses_a_host_like_the_connection_test() {
    let server = Loopback::start(0);
    let bench = Bench::new();
    let open = |revision: String| {
        let place = Place::Host {
            revision,
            row: 0,
            path: None,
        };
        open::execute(
            &bench.locations,
            &Passphrases::default(),
            &server.home,
            &place,
        )
        .unwrap_err()
    };
    assert!(matches!(open("old".into()), Outcome::Stale));
    // The key is accepted, but this server allows no sessions and so no SFTP.
    let revision = read::execute(&server.home).revision;
    let outcome = open(revision.clone());
    assert!(matches!(outcome, Outcome::Unsupported), "{outcome:?}");
    fs::remove_file(server.home.join(".ssh/known_hosts")).unwrap();
    assert!(matches!(open(revision), Outcome::UnknownHost(_)));
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn treats_only_this_computer_as_local() {
    let server = Loopback::start(10);
    let mut bench = Bench::new();
    let host = connect(&bench, &server);
    let source = bench.source.to_str().unwrap();
    assert_eq!(
        reveal::execute(&bench.locations, &host, source),
        Err(FileError::Failed)
    );
    put(&bench.source.join("key"), "new", 0o600, 1);
    bench.to = host;
    bench.target = bench.home.join(".ssh");
    fs::create_dir(&bench.target).unwrap();
    let result = bench.copy_with(&["key"], Existing::Ask, |_| {});
    assert!(matches!(result, Ok(CopyResult::Done { copied: 1, .. })));
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn lists_while_a_copy_uses_the_location() {
    let server = Loopback::start(10);
    for upload in [true, false] {
        let mut bench = Bench::new();
        let host = connect(&bench, &server);
        if upload {
            bench.to = host.clone();
        } else {
            bench.from = host.clone();
        }
        let content = pattern(BUFFER * 100);
        put(&bench.source.join("big"), &content, 0o644, 5);
        let folder = bench.source.to_str().unwrap();
        let (started, ready) = mpsc::channel();
        let (listed, first) = mpsc::channel();
        let bench = &bench;
        std::thread::scope(|scope| {
            let copy = scope.spawn(move || {
                bench.copy_with(&["big"], Existing::Ask, |update| {
                    let _ = started.send(());
                    if update.done < update.total {
                        // The transfer goes on only once a listing got through.
                        first.recv_timeout(Duration::from_secs(10)).unwrap();
                    }
                })
            });
            ready.recv().unwrap();
            while !copy.is_finished() {
                let listing = list::execute(&bench.locations, &host, folder).unwrap();
                assert_eq!(listing.entries.len(), 1);
                let _ = listed.send(());
            }
            let result = copy.join().unwrap();
            assert!(matches!(result, Ok(CopyResult::Done { copied: 1, .. })));
        });
        assert!(fs::read(bench.target.join("big")).unwrap() == content);
    }
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn reports_a_dropped_connection_as_closed() {
    let server = Loopback::start(10);
    for upload in [true, false] {
        let mut bench = Bench::new();
        let host = connect(&bench, &server);
        if upload {
            bench.to = host.clone();
        } else {
            bench.from = host.clone();
        }
        put(&bench.source.join("big"), pattern(BUFFER * 40), 0o644, 5);
        let result = bench.copy_with(&["big"], Existing::Ask, |_| {
            server.signal_sessions("-KILL");
        });
        assert_eq!(result, Err(FileError::Closed));
        assert!(!bench.target.join("big").exists());
        if !upload {
            assert_eq!(fs::read_dir(&bench.target).unwrap().count(), 0);
        }
        let folder = bench.source.to_str().unwrap();
        let result = list::execute(&bench.locations, &host, folder);
        assert_eq!(result.unwrap_err(), FileError::Closed);
        bench.locations.close(&host);
        let again = connect(&bench, &server);
        assert!(list::execute(&bench.locations, &again, folder).is_ok());
    }
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn outlives_the_connect_deadline_but_not_a_silent_server() {
    let server = Loopback::start(10);
    let bench = Bench::new();
    let report = read::execute(&server.home);
    let plan = planner::plan(&server.home, &report, &report.revision, 0, None).unwrap();
    let deadline = Duration::from_secs(1);
    let connection =
        transport::session_with_timeout(&server.home, &plan, &Passphrases::default(), deadline)
            .unwrap();
    let remote = Remote::open(connection, deadline).unwrap();
    let id = bench.locations.add(Arc::new(remote)).unwrap();
    let folder = bench.source.to_str().unwrap();
    std::thread::sleep(deadline * 2);
    assert!(list::execute(&bench.locations, &id, folder).is_ok());

    server.signal_sessions("-STOP");
    let started = Instant::now();
    for _ in 0..2 {
        let result = list::execute(&bench.locations, &id, folder);
        assert_eq!(result.unwrap_err(), FileError::Closed);
    }
    bench.locations.close(&id);
    assert!(started.elapsed() < deadline * 4);
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn deletes_renames_and_creates_folders_over_sftp() {
    let server = Loopback::start(20);
    for scenario in [
        renames_without_replacing,
        creates_folders_without_replacing,
        |bench: &Bench| refuses_the_home_folder(bench, &remote_home(bench)),
        deletes_for_good_without_following_links,
        deletes_the_rest_when_an_item_is_already_gone,
        reports_what_it_could_not_delete,
        stops_deleting_midway,
        never_deletes_through_a_folder_that_became_a_link,
    ] {
        let mut bench = Bench::new();
        bench.from = connect(&bench, &server);
        scenario(&bench);
    }
}

fn remote_home(bench: &Bench) -> std::path::PathBuf {
    let disk = bench.locations.get(&bench.from).unwrap();
    disk.resolve(std::path::Path::new(".")).unwrap()
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn follows_the_copy_rules_through_jump_servers() {
    let server = Loopback::start(10);
    let (gate, middle) = (Loopback::start(0), Loopback::start(0));
    server.jump_through(&[("gate", &gate), ("middle", &middle)]);
    each_way(&server, copies_a_nested_folder);
    for upload in [true, false] {
        let mut bench = Bench::new();
        let id = connect(&bench, &server);
        if upload {
            bench.to = id;
        } else {
            bench.from = id;
        }
        // Larger than every window and socket buffer on the way.
        let bytes: Vec<u8> = (0..24 << 20).map(|n: u32| (n ^ (n >> 11)) as u8).collect();
        fs::write(bench.source.join("large"), &bytes).unwrap();
        let result = bench.copy(&["large"], Existing::Ask);
        assert!(result.is_ok(), "{result:?}");
        assert!(fs::read(bench.target.join("large")).unwrap() == bytes);
    }
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn deletes_and_renames_through_a_jump_server() {
    let server = Loopback::start(10);
    let gate = Loopback::start(0);
    server.jump_through(&[("gate", &gate)]);
    for scenario in [
        deletes_for_good_without_following_links,
        renames_without_replacing,
        creates_folders_without_replacing,
        |bench: &Bench| refuses_the_home_folder(bench, &remote_home(bench)),
    ] {
        let mut bench = Bench::new();
        bench.from = connect(&bench, &server);
        scenario(&bench);
    }

    // A second connection over the same route uses the same place.
    let mut bench = Bench::new();
    bench.from = connect(&bench, &server);
    fs::write(bench.source.join("file"), "").unwrap();
    let file = || vec![item(&bench.source, "file")];
    let same = bench.locations.get(&connect(&bench, &server)).unwrap();
    let copy = bench.copies.start("running", [same.machine(), None]);
    assert_eq!(bench.delete(file(), true, |_| {}), Err(FileError::Busy));
    drop(copy);
    assert!(bench.delete(file(), true, |_| {}).is_ok());
    assert!(!bench.source.join("file").exists());
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn opens_a_protected_key_with_the_passphrase_typed_before() {
    let server = Loopback::start(10);
    lock(
        &server.home.join(".ssh/client_key"),
        "right words",
        "RFC4716",
    );
    let mut bench = Bench::new();
    let place = Place::Host {
        revision: read::execute(&server.home).revision,
        row: 0,
        path: None,
    };
    let passphrases = Passphrases::default();
    let open = || open::execute(&bench.locations, &passphrases, &server.home, &place);
    let Err(Outcome::LockedIdentity(path)) = open() else {
        panic!("a protected key needs its passphrase");
    };
    unlock_key::execute(&passphrases, &path, "right words".to_owned().into()).unwrap();
    assert!(open().is_ok());
    bench.from = open().unwrap().id;
    deletes_for_good_without_following_links(&bench);
}
