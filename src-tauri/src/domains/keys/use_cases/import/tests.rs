use std::fs;
use std::os::unix::fs::{MetadataExt, PermissionsExt, symlink};

use ed25519_dalek::SigningKey;
use ssh_key::{LineEnding, PrivateKey, private::Ed25519Keypair};

use super::*;

fn fixture() -> (tempfile::TempDir, PathBuf, PathBuf) {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path().canonicalize().unwrap();
    fs::set_permissions(&home, fs::Permissions::from_mode(0o700)).unwrap();
    let source = home.join("work.pem");
    let signing = SigningKey::from_bytes(&[9; 32]);
    let pair = Ed25519Keypair::from_bytes(&signing.to_keypair_bytes()).unwrap();
    let key = PrivateKey::new(pair.into(), "secret comment").unwrap();
    fs::write(&source, key.to_openssh(LineEnding::LF).unwrap().as_bytes()).unwrap();
    (temp, home, source)
}

#[test]
fn copies_exact_bytes_and_requires_explicit_verified_reuse() {
    let (_temp, home, source) = fixture();
    let sessions = Imports::default();
    let import = || sessions.start(&home, &source);
    let result = import();
    assert_eq!(result.status, Imported);
    let reply = serde_json::to_string(&result).unwrap();
    assert!(!reply.contains("secret comment"));
    let key = fs::read_to_string(&source).unwrap();
    assert!(
        key.lines()
            .filter(|line| line.len() >= 16)
            .all(|line| !reply.contains(line))
    );
    let dest = home.join(".ssh/work.pem");
    let bytes = fs::read(&source).unwrap();
    assert!(fs::read(&dest).unwrap() == bytes);
    assert_eq!(dest.metadata().unwrap().mode() & 0o777, 0o600);
    let duplicate = import();
    assert_eq!(duplicate.status, Duplicate);
    let id = duplicate.id.unwrap();
    assert_eq!(sessions.resolve(&home, &id, None).status, Reused);
    assert_eq!(sessions.resolve(&home, &id, None).status, Changed);
    let id = import().id.unwrap();
    fs::write(&dest, [bytes.as_slice(), b"\n"].concat()).unwrap();
    assert_ne!(sessions.resolve(&home, &id, None).status, Reused);
    let collision = import();
    assert_eq!(collision.status, Collision);
    assert_eq!(
        sessions
            .resolve(&home, &collision.id.unwrap(), Some("other"))
            .status,
        Imported
    );
    assert!(fs::read(home.join(".ssh/other")).unwrap() == bytes);
    fs::set_permissions(&dest, fs::Permissions::from_mode(0o644)).unwrap();
    fs::write(&dest, &bytes).unwrap();
    let conflict = import();
    assert_eq!(conflict.status, Collision);
    assert_eq!(
        sessions.resolve(&home, &conflict.id.unwrap(), None).status,
        Changed
    );
    assert_eq!(
        sessions
            .resolve(&home, &import().id.unwrap(), Some("renamed"))
            .status,
        Imported
    );
    assert!(fs::read(home.join(".ssh/renamed")).unwrap() == bytes);
    assert_eq!(dest.metadata().unwrap().mode() & 0o777, 0o644);
    assert!(fs::read(&dest).unwrap() == bytes);
}

#[test]
fn unsuitable_source_names_and_retries_never_authorize_unsafe_paths() {
    let (_temp, home, source) = fixture();
    let sessions = Imports::default();
    let download = home.join("work (1).pem");
    fs::rename(source, &download).unwrap();
    let conflict = sessions.start(&home, &download);
    assert_eq!(conflict.status, Unsafe);
    let id = conflict.id.unwrap();
    let retry = sessions.resolve(&home, &id, Some("config"));
    assert_eq!(retry.status, Unsafe);
    let next = retry.id.unwrap();
    assert_ne!(id, next);
    assert_eq!(sessions.resolve(&home, &id, Some("stale")).status, Changed);
    assert!(!home.join(".ssh").exists());
    assert_eq!(
        sessions.resolve(&home, &next, Some("work")).status,
        Imported
    );
    assert!(fs::read(home.join(".ssh/work")).unwrap() == fs::read(&download).unwrap());
    fs::write(&download, "invalid").unwrap();
    assert!(sessions.start(&home, &download).id.is_none());
}

#[test]
fn rejects_stale_or_expired_grants_and_unsafe_names() {
    let (_temp, home, source) = fixture();
    let sessions = Imports::default();
    let import = || sessions.start(&home, &source);
    assert_eq!(import().status, Imported);
    for name in [
        "../other",
        "config",
        "CONFIG",
        "authorized_keys",
        "rc",
        "a/b",
        ".",
        "",
    ] {
        let id = import().id.unwrap();
        assert_eq!(sessions.resolve(&home, &id, Some(name)).status, Unsafe);
    }
    let id = import().id.unwrap();
    sessions.0.lock().unwrap().get_mut(&id).unwrap().created -= TTL;
    assert_eq!(sessions.resolve(&home, &id, Some("other")).status, Changed);
    let id = import().id.unwrap();
    fs::write(&source, "different").unwrap();
    assert_eq!(sessions.resolve(&home, &id, Some("other")).status, Changed);
    assert!(!home.join(".ssh/other").exists());
}

#[test]
fn accepts_locked_containers_only_with_a_kdf_and_ciphertext() {
    use crate::domains::keys::types::Status as InventoryStatus;
    use base64::{Engine, engine::general_purpose::STANDARD};

    fn field(out: &mut Vec<u8>, value: &[u8]) {
        out.extend_from_slice(&(value.len() as u32).to_be_bytes());
        out.extend_from_slice(value);
    }

    let (_temp, home, source) = fixture();
    let key = PrivateKey::from_openssh(fs::read(&source).unwrap()).unwrap();
    let public = key.public_key().to_bytes().unwrap();
    let mut kdf = Vec::new();
    field(&mut kdf, &[7; 16]);
    kdf.extend_from_slice(&16u32.to_be_bytes());
    let sessions = Imports::default();
    let import = |data: &[u8], options: &[u8]| {
        let mut raw = b"openssh-key-v1\0".to_vec();
        field(&mut raw, b"aes256-ctr");
        field(
            &mut raw,
            if options.is_empty() {
                b"none"
            } else {
                b"bcrypt"
            },
        );
        field(&mut raw, options);
        raw.extend_from_slice(&1u32.to_be_bytes());
        field(&mut raw, &public);
        field(&mut raw, data);
        let mut pem = String::from("-----BEGIN OPENSSH PRIVATE KEY-----\n");
        for line in STANDARD.encode(raw).as_bytes().chunks(70) {
            pem.push_str(std::str::from_utf8(line).unwrap());
            pem.push('\n');
        }
        pem.push_str("-----END OPENSSH PRIVATE KEY-----\n");
        fs::write(&source, pem).unwrap();
        sessions.start(&home, &source).status
    };
    assert_eq!(import(&[], &kdf), Invalid);
    assert_eq!(import(&[1; 16], &kdf), Invalid);
    assert_eq!(import(&[1; 128], &kdf), Invalid);
    assert_eq!(import(&[1; 143], &kdf), Invalid);
    assert_eq!(import(&[1; 144], &[]), Invalid);
    assert_eq!(import(&[1; 144], &kdf), Imported);
    let entry = probe::inspect(&home.join(".ssh/work.pem"), String::new());
    assert_eq!(entry.status, InventoryStatus::Locked);
}

#[test]
fn rejects_public_and_legacy_encrypted_pem_without_writing() {
    let (_temp, home, source) = fixture();
    let sessions = Imports::default();
    let key = PrivateKey::from_openssh(fs::read(&source).unwrap()).unwrap();
    fs::write(&source, key.public_key().to_openssh().unwrap()).unwrap();
    assert_eq!(sessions.start(&home, &source).status, Unsupported);
    fs::write(
        &source,
        "-----BEGIN RSA PRIVATE KEY-----\nProc-Type: 4,ENCRYPTED\n\
         DEK-Info: AES-256-CBC,00112233445566778899AABBCCDDEEFF\n\n\
         AAAAAAAAAAAAAAAAAAAAAA==\n-----END RSA PRIVATE KEY-----",
    )
    .unwrap();
    assert_eq!(sessions.start(&home, &source).status, Unsupported);
    assert!(!home.join(".ssh").exists());
}

#[cfg(target_os = "macos")]
#[test]
fn imports_a_generated_pkcs1_rsa_pem() {
    let (_temp, home, _) = fixture();
    let source = home.join("aws.pem");
    let status = std::process::Command::new("/usr/bin/ssh-keygen")
        .current_dir(&home)
        .env_clear()
        .env("HOME", &home)
        .args([
            "-q", "-t", "rsa", "-b", "2048", "-m", "PEM", "-N", "", "-C", "", "-f",
        ])
        .arg(&source)
        .status()
        .unwrap();
    assert!(status.success());
    let result = Imports::default().start(&home, &source);
    assert_eq!(result.status, Imported);
    assert!(result.fingerprint.is_some());
    assert!(fs::read(home.join(".ssh/aws.pem")).unwrap() == fs::read(source).unwrap());
}

#[test]
fn refuses_links_malformed_and_oversized_files() {
    let (_temp, home, source) = fixture();
    let sessions = Imports::default();
    let bad = home.join("bad");
    symlink(&source, &bad).unwrap();
    assert_eq!(sessions.start(&home, &bad).status, Unsafe);
    fs::remove_file(&bad).unwrap();
    fs::write(
        &bad,
        "-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----",
    )
    .unwrap();
    assert_eq!(sessions.start(&home, &bad).status, Invalid);
    fs::File::create(&bad).unwrap().set_len(300_000).unwrap();
    assert_eq!(sessions.start(&home, &bad).status, Invalid);
    symlink(&home, home.join(".ssh")).unwrap();
    assert_eq!(sessions.start(&home, &source).status, Unsafe);
    fs::remove_file(home.join(".ssh")).unwrap();
    fs::create_dir(home.join(".ssh")).unwrap();
    symlink(&bad, home.join(".ssh/work.pem")).unwrap();
    assert_eq!(sessions.start(&home, &source).status, Unsafe);
    assert_eq!(bad.metadata().unwrap().len(), 300_000);
}
