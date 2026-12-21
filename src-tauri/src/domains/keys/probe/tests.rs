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
        assert_eq!(inspect(&path, String::new()).status, Status::Unsafe);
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
