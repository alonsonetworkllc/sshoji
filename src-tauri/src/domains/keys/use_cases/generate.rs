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
    algorithm: &str,
    format: &str,
) -> Result<Generated, &'static str> {
    use ssh_key::{Algorithm, EcdsaCurve, HashAlg, LineEnding, PrivateKey, rand_core::OsRng};
    use zeroize::Zeroizing;

    use crate::domains::{
        hosts::{private, types::EditError},
        keys::probe,
    };

    let name = name.split_whitespace().collect::<Vec<_>>().join("-");
    if !super::import::safe_name(&name) || name.len() > 255 - ".pub".len() {
        return Err("invalidName");
    }
    if comment.len() > 1024 || comment.chars().any(char::is_control) {
        return Err("invalidComment");
    }
    if passphrase.is_empty() && !allow_empty {
        return Err("passphraseRequired");
    }

    let algorithm = match algorithm {
        "ed25519" => Algorithm::Ed25519,
        "rsa" => Algorithm::Rsa { hash: None },
        "ecdsa" => Algorithm::Ecdsa {
            curve: EcdsaCurve::NistP256,
        },
        _ => return Err("invalidAlgorithm"),
    };
    if format != "openssh" && (format != "pem" || algorithm == Algorithm::Ed25519) {
        return Err("invalidFormat");
    }
    let mut key = if matches!(algorithm, Algorithm::Rsa { .. }) {
        use pkcs1::DecodeRsaPrivateKey;
        let rsa = openssl::rsa::Rsa::generate(3072).map_err(|_| "failed")?;
        let der = zeroize::Zeroizing::new(rsa.private_key_to_der().map_err(|_| "failed")?);
        let rsa = rsa::RsaPrivateKey::from_pkcs1_der(&der).map_err(|_| "failed")?;
        let pair = ssh_key::private::RsaKeypair::try_from(rsa).map_err(|_| "failed")?;
        PrivateKey::new(pair.into(), "").map_err(|_| "failed")?
    } else {
        PrivateKey::random(&mut OsRng, algorithm).map_err(|_| "failed")?
    };
    key.set_comment(comment);
    let fingerprint = key.public_key().fingerprint(HashAlg::Sha256).to_string();
    let mut public = key.public_key().to_openssh().map_err(|_| "failed")?;
    public.push('\n');
    let secret = if format == "pem" {
        pem(&key, passphrase)?
    } else {
        if !passphrase.is_empty() {
            key = key.encrypt(&mut OsRng, passphrase).map_err(|_| "failed")?;
        }
        Zeroizing::new(
            key.to_openssh(LineEnding::LF)
                .map_err(|_| "failed")?
                .to_string(),
        )
    };
    let public_name = format!("{name}.pub");
    let root = || {
        probe::directory(home)
            .map(|p| p.dir)
            .map_err(|_| EditError::Unsafe)
    };
    let outputs = [
        (name.as_str(), secret.as_str()),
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

#[cfg(any(target_os = "macos", all(test, target_os = "linux")))]
fn pem(
    key: &ssh_key::PrivateKey,
    passphrase: &str,
) -> Result<zeroize::Zeroizing<String>, &'static str> {
    use openssl::{
        bn::{BigNum, BigNumContext},
        ec::{EcGroup, EcKey, EcPoint},
        nid::Nid,
        pkey::PKey,
        rsa::Rsa,
        symm::Cipher,
    };
    use pkcs1::EncodeRsaPrivateKey;
    use ssh_key::private::KeypairData;
    use zeroize::Zeroizing;

    let private = match key.key_data() {
        KeypairData::Rsa(pair) => {
            let number = |value: &ssh_key::Mpint| {
                value
                    .as_positive_bytes()
                    .map(rsa::BigUint::from_bytes_be)
                    .ok_or("failed")
            };
            let rsa = rsa::RsaPrivateKey::from_components(
                number(&pair.public.n)?,
                number(&pair.public.e)?,
                number(&pair.private.d)?,
                vec![number(&pair.private.p)?, number(&pair.private.q)?],
            )
            .map_err(|_| "failed")?;
            let der = rsa.to_pkcs1_der().map_err(|_| "failed")?;
            PKey::from_rsa(Rsa::private_key_from_der(der.as_bytes()).map_err(|_| "failed")?)
                .map_err(|_| "failed")?
        }
        KeypairData::Ecdsa(pair) => {
            let group = EcGroup::from_curve_name(Nid::X9_62_PRIME256V1).map_err(|_| "failed")?;
            let mut context = BigNumContext::new().map_err(|_| "failed")?;
            let point = EcPoint::from_bytes(&group, pair.public_key_bytes(), &mut context)
                .map_err(|_| "failed")?;
            let scalar = BigNum::from_slice(pair.private_key_bytes()).map_err(|_| "failed")?;
            let ec =
                EcKey::from_private_components(&group, &scalar, &point).map_err(|_| "failed")?;
            PKey::from_ec_key(ec).map_err(|_| "failed")?
        }
        _ => return Err("invalidFormat"),
    };
    let bytes = if passphrase.is_empty() {
        private.private_key_to_pem_pkcs8()
    } else {
        private.private_key_to_pem_pkcs8_passphrase(Cipher::aes_256_cbc(), passphrase.as_bytes())
    }
    .map_err(|_| "failed")?;
    let bytes = Zeroizing::new(bytes);
    Ok(Zeroizing::new(
        std::str::from_utf8(&bytes)
            .map_err(|_| "failed")?
            .to_owned(),
    ))
}

/// Decline writes on platforms without a proven protected writer.
#[cfg(not(any(target_os = "macos", all(test, target_os = "linux"))))]
pub fn execute(
    _: &Path,
    _: &str,
    _: &str,
    _: &str,
    _: bool,
    _: &str,
    _: &str,
) -> Result<Generated, &'static str> {
    Err("unavailable")
}
