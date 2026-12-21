use std::path::Path;

#[cfg(all(test, any(target_os = "macos", target_os = "linux")))]
mod tests;

/// Public metadata for a newly created pair.
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Generated {
    path: String,
    public_path: String,
    fingerprint: String,
}

/// Create both files exclusively under the protected SSH directory.
#[cfg(any(target_os = "macos", all(test, target_os = "linux")))]
pub fn execute(
    home: &Path,
    name: &str,
    comment: &str,
    passphrase: &str,
    allow_empty: bool,
) -> Result<Generated, &'static str> {
    use ssh_key::{Algorithm, HashAlg, LineEnding, PrivateKey, rand_core::OsRng};

    use crate::domains::{
        hosts::{private, types::EditError},
        keys::probe,
    };

    if !super::import::safe_name(name) || name.len() > 255 - ".pub".len() {
        return Err("invalidName");
    }
    if comment.len() > 1024 || comment.chars().any(char::is_control) {
        return Err("invalidComment");
    }
    if passphrase.is_empty() && !allow_empty {
        return Err("passphraseRequired");
    }

    let mut key = PrivateKey::random(&mut OsRng, Algorithm::Ed25519).map_err(|_| "failed")?;
    key.set_comment(comment);
    let fingerprint = key.public_key().fingerprint(HashAlg::Sha256).to_string();
    let mut public = key.public_key().to_openssh().map_err(|_| "failed")?;
    public.push('\n');
    if !passphrase.is_empty() {
        key = key.encrypt(&mut OsRng, passphrase).map_err(|_| "failed")?;
    }
    let secret = key.to_openssh(LineEnding::LF).map_err(|_| "failed")?;
    let public_name = format!("{name}.pub");
    let root = || {
        probe::directory(home)
            .map(|p| p.dir)
            .map_err(|_| EditError::Unsafe)
    };
    let outputs = [
        (name, secret.as_str()),
        (public_name.as_str(), public.as_str()),
    ];
    if let Err(error) = private::create(root, outputs) {
        // Exclusive open reports a generic write failure. Inspect only after rollback.
        if matches!(error, EditError::WriteFailed) {
            for (filename, _) in outputs {
                match private::existing(root().map_err(|_| "unsafe")?, filename, "") {
                    Ok(Some(_)) => return Err("collision"),
                    Ok(None) => (),
                    Err(_) => return Err("unsafe"),
                }
            }
            return Err("failed");
        }
        return Err("unsafe");
    }
    Ok(Generated {
        path: format!("~/.ssh/{name}"),
        public_path: format!("~/.ssh/{public_name}"),
        fingerprint,
    })
}

/// Decline writes on platforms without a proven protected writer.
#[cfg(not(any(target_os = "macos", all(test, target_os = "linux"))))]
pub fn execute(_: &Path, _: &str, _: &str, _: &str, _: bool) -> Result<Generated, &'static str> {
    Err("unavailable")
}
