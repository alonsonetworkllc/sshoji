use std::fs;

use ed25519_dalek::SigningKey;
use pkcs8::EncodePrivateKey;
use ssh_key::{LineEnding, private::Ed25519Keypair};

use super::*;

#[test]
fn public_private_and_pkcs8_share_only_public_metadata() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().canonicalize().unwrap().join("fixture");
    let signing = SigningKey::from_bytes(&[7; 32]);
    let pair = Ed25519Keypair::from_bytes(&signing.to_keypair_bytes()).unwrap();
    let key = PrivateKey::new(pair.into(), "ignored comment").unwrap();
    let fingerprint = key.public_key().fingerprint(HashAlg::Sha256).to_string();
    fs::write(&path, key.public_key().to_openssh().unwrap()).unwrap();
    let public = inspect(&path, "fixture".into());
    assert_eq!(public.kind, Kind::Public);
    assert_eq!(public.status, Status::Available);
    assert_eq!(public.reason, None);
    assert_eq!(public.fingerprint.as_deref(), Some(fingerprint.as_str()));
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&path, fs::Permissions::from_mode(0o600)).unwrap();
    }
    #[cfg(windows)]
    windows::set_fixture_permissions(&path, false);
    for pem in [
        key.to_openssh(LineEnding::LF).unwrap(),
        signing.to_pkcs8_pem(LineEnding::LF).unwrap(),
    ] {
        fs::write(&path, pem.as_bytes()).unwrap();
        let private = inspect(&path, "fixture".into());
        assert_eq!(private.kind, Kind::Private);
        assert_eq!(private.status, Status::Available);
        assert_eq!(private.algorithm.as_deref(), Some("ssh-ed25519"));
        assert_eq!(private.fingerprint, public.fingerprint);
    }
    #[cfg(windows)]
    {
        windows::set_fixture_permissions(&path, true);
        assert_eq!(inspect(&path, String::new()).status, Status::Unsafe);
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&path, fs::Permissions::from_mode(0o644)).unwrap();
        let unsafe_key = inspect(&path, String::new());
        assert_eq!(unsafe_key.status, Status::Unsafe);
        assert_eq!(unsafe_key.reason, Some(Reason::UnsafePermissions));
    }
}

#[test]
fn reads_openssh_keys_wrapped_at_any_width() {
    let signing = SigningKey::from_bytes(&[7; 32]);
    let pair = Ed25519Keypair::from_bytes(&signing.to_keypair_bytes()).unwrap();
    let key = PrivateKey::new(pair.into(), "").unwrap();
    let pem = key.to_openssh(LineEnding::LF).unwrap();
    let lines: Vec<_> = pem.trim().lines().collect();
    let (first, last) = (lines[0], lines[lines.len() - 1]);
    let body = lines[1..lines.len() - 1].concat();
    for width in [64, 76, body.len()] {
        let body: Vec<_> = body
            .as_bytes()
            .chunks(width)
            .map(|line| std::str::from_utf8(line).unwrap())
            .collect();
        for ending in ["\n", "\r\n"] {
            let text = [&[first], body.as_slice(), &[last]].concat().join(ending);
            let mut entry = empty(String::new());
            classify(&text, &mut entry);
            assert_eq!(entry.kind, Kind::Private, "{width}");
            assert_eq!(entry.status, Status::Available, "{width}");
        }
    }
}

#[test]
fn distinguishes_missing_unrelated_and_oversized_files() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().canonicalize().unwrap().join("id_rsa");
    let probe = || inspect(&path, String::new());
    assert_eq!(probe().status, Status::Missing);
    fs::write(&path, "-----BEGIN RSA PRIVATE KEY-----\nnot a key").unwrap();
    let invalid = probe();
    assert_eq!(invalid.kind, Kind::Unknown);
    assert_eq!(invalid.status, Status::Invalid);
    fs::File::create(&path)
        .unwrap()
        .set_len(MAX_BYTES + 1)
        .unwrap();
    assert_eq!(probe().status, Status::Unreadable);
}

#[test]
fn reports_safe_reasons_without_file_contents() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().canonicalize().unwrap().join("key");
    let probe = || inspect(&path, "key".into());
    assert_eq!(probe().reason, Some(Reason::Missing));
    for (content, reason) in [
        ("", Reason::Empty),
        (
            "-----BEGIN RSA PRIVATE KEY-----\nnot a key",
            Reason::IncompletePem,
        ),
        (
            "-----BEGIN OPENSSH PRIVATE KEY-----\ntruncated",
            Reason::IncompletePem,
        ),
        (
            "-----BEGIN RSA PRIVATE KEY-----\nnot a key\n-----END RSA PRIVATE KEY-----",
            Reason::MalformedPem,
        ),
        (
            "-----BEGIN DSA PRIVATE KEY-----\nAAAA\n-----END DSA PRIVATE KEY-----",
            Reason::Unsupported,
        ),
    ] {
        fs::write(&path, content).unwrap();
        assert_eq!(probe().reason, Some(reason));
    }
    fs::write(&path, [0xff]).unwrap();
    assert_eq!(probe().reason, Some(Reason::Binary));
    fs::File::create(&path)
        .unwrap()
        .set_len(MAX_BYTES + 1)
        .unwrap();
    assert_eq!(probe().reason, Some(Reason::TooLarge));
}

#[cfg(unix)]
#[test]
fn refuses_links_at_any_component() {
    use std::os::unix::fs::symlink;
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().canonicalize().unwrap();
    let path = root.join("file");
    fs::write(&path, "unrelated").unwrap();
    symlink(&path, root.join("link")).unwrap();
    symlink(&root, root.join("parent")).unwrap();
    for name in ["link", "parent/file"] {
        assert_eq!(
            inspect(&root.join(name), name.into()).status,
            Status::Unreadable
        );
    }
}
