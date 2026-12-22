use std::fs;
use std::os::unix::fs::{MetadataExt, PermissionsExt, symlink};
use std::path::PathBuf;

use ssh_key::{Algorithm, HashAlg, PrivateKey, PublicKey};

use super::*;
use crate::domains::keys::{probe, types::Status};

#[test]
fn generates_supported_formats_and_normalizes_names() {
    let (_temp, home) = fixture();
    for (algorithm, format, passphrase) in [
        ("ed25519", "openssh", ""),
        ("rsa", "openssh", ""),
        ("ecdsa", "openssh", "secret"),
        ("rsa", "pem", ""),
        ("ecdsa", "pem", "secret"),
    ] {
        let name = format!("{algorithm} {format}");
        let generated = execute(&home, &name, "", passphrase, true, algorithm, format)
            .unwrap_or_else(|error| panic!("{algorithm} {format}: {error}"));
        let path = home.join(".ssh").join(name.replace(' ', "-"));
        assert_eq!(generated.path, format!("~/.ssh/{}", name.replace(' ', "-")));
        let text = fs::read_to_string(&path).unwrap();
        let mut entry = probe::empty(String::new());
        probe::classify(text.trim(), &mut entry);
        assert_eq!(entry.kind, crate::domains::keys::types::Kind::Private);
        if format == "openssh" {
            let key = PrivateKey::from_openssh(&text).unwrap();
            let key = if passphrase.is_empty() {
                key
            } else {
                key.decrypt(passphrase).unwrap()
            };
            let public = PublicKey::read_openssh_file(
                &path.with_file_name(format!("{}.pub", name.replace(' ', "-"))),
            )
            .unwrap();
            assert_eq!(key.public_key(), &public);
        } else {
            let private = if passphrase.is_empty() {
                openssl::pkey::PKey::private_key_from_pem(text.as_bytes()).unwrap()
            } else {
                openssl::pkey::PKey::private_key_from_pem_passphrase(
                    text.as_bytes(),
                    passphrase.as_bytes(),
                )
                .unwrap()
            };
            assert_eq!(private.bits(), if algorithm == "rsa" { 3072 } else { 256 });
        }
    }
    assert_eq!(
        execute(&home, "bad", "", "", true, "ed25519", "pem").err(),
        Some("invalidFormat")
    );
}

fn fixture() -> (tempfile::TempDir, PathBuf) {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path().canonicalize().unwrap();
    fs::set_permissions(&home, fs::Permissions::from_mode(0o700)).unwrap();
    (temp, home)
}

#[test]
fn encrypted_pair_round_trips_and_inventory_recognizes_it() {
    let (_temp, home) = fixture();
    let result = execute(
        &home, "work", "office", " phrase ", false, "ed25519", "openssh",
    )
    .unwrap();
    assert_eq!(result.path, "~/.ssh/work");
    assert_eq!(result.public_path, "~/.ssh/work.pub");
    let dir = home.join(".ssh");
    for (name, mode) in [("", 0o700), ("work", 0o600), ("work.pub", 0o600)] {
        assert_eq!(dir.join(name).metadata().unwrap().mode() & 0o777, mode);
    }
    let text = fs::read_to_string(dir.join("work")).unwrap();
    let reply = serde_json::to_string(&result).unwrap();
    assert!(!reply.contains(" phrase "));
    let key_lines = text.lines().filter(|line| line.len() >= 16);
    assert!(key_lines.clone().all(|line| !reply.contains(line)));
    let encrypted = PrivateKey::from_openssh(&text).unwrap();
    assert!(encrypted.is_encrypted());
    let key = encrypted.decrypt(" phrase ").unwrap();
    let public = PublicKey::read_openssh_file(&dir.join("work.pub")).unwrap();
    assert_eq!(public.algorithm(), Algorithm::Ed25519);
    assert_eq!(public.comment(), "office");
    assert_eq!(key.public_key(), &public);
    assert_eq!(
        public.fingerprint(HashAlg::Sha256).to_string(),
        result.fingerprint
    );
    let mut entry = probe::empty(String::new());
    probe::classify(text.trim(), &mut entry);
    assert_eq!(entry.status, Status::Locked);
    let inventory = serde_json::to_string(&entry).unwrap();
    assert!(key_lines.clone().all(|line| !inventory.contains(line)));
    assert_eq!(entry.fingerprint, Some(result.fingerprint));
}

#[test]
fn validates_before_writing_and_requires_empty_consent() {
    let (_temp, home) = fixture();
    for name in ["../key", "Config", ".hidden", &"x".repeat(252)] {
        assert_eq!(
            execute(&home, name, "", "", true, "ed25519", "openssh").err(),
            Some("invalidName")
        );
    }
    assert_eq!(
        execute(&home, "id", "a\nb", "", true, "ed25519", "openssh").err(),
        Some("invalidComment")
    );
    assert_eq!(
        execute(&home, "id", "", "", false, "ed25519", "openssh").err(),
        Some("passphraseRequired")
    );
    assert!(!home.join(".ssh").exists());
    execute(&home, "id", "", "", true, "ed25519", "openssh").unwrap();
    let key = PrivateKey::read_openssh_file(&home.join(".ssh/id")).unwrap();
    assert!(!key.is_encrypted());
}

#[test]
fn preserves_either_collision_and_rolls_back_the_other_half() {
    for (taken, other) in [("work", "work.pub"), ("work.pub", "work")] {
        let (_temp, home) = fixture();
        let dir = home.join(".ssh");
        fs::create_dir(&dir).unwrap();
        fs::set_permissions(&dir, fs::Permissions::from_mode(0o700)).unwrap();
        let target = dir.join(taken);
        fs::write(&target, "original").unwrap();
        assert_eq!(
            execute(&home, "work", "", "", true, "ed25519", "openssh").err(),
            Some("collision")
        );
        assert_eq!(fs::read_to_string(&target).unwrap(), "original");
        assert!(!dir.join(other).exists());
        fs::remove_file(&target).unwrap();
        symlink(home.join("outside"), &target).unwrap();
        assert_eq!(
            execute(&home, "work", "", "", true, "ed25519", "openssh").err(),
            Some("unsafe")
        );
        assert!(target.is_symlink());
        assert!(!home.join("outside").exists());
        assert!(!dir.join(other).exists());
    }
}
