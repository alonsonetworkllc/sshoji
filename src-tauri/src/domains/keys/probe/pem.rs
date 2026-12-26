use base64::{Engine, engine::general_purpose::STANDARD};
use ed25519_dalek::SigningKey;
use pkcs8::{
    DecodePrivateKey, EncryptedPrivateKeyInfo, PrivateKeyInfo, SecretDocument,
    SubjectPublicKeyInfoRef,
};
use ssh_key::{
    Mpint,
    public::{EcdsaPublicKey, Ed25519PublicKey, KeyData, RsaPublicKey},
};

use super::{KeyEntry, Kind, Reason, Status, describe};

pub(super) fn classify(text: &str, entry: &mut KeyEntry) {
    if let Ok((label, doc)) = SecretDocument::from_pem(text) {
        let der = doc.as_bytes();
        if label == "ENCRYPTED PRIVATE KEY" && EncryptedPrivateKeyInfo::try_from(der).is_ok() {
            entry.kind = Kind::Private;
            entry.status = Status::Locked;
            entry.reason = None;
        } else if let Some((kind, key)) = decode(label, der) {
            describe(entry, kind, &key);
        } else if label == "PRIVATE KEY" {
            if let Ok(info) = PrivateKeyInfo::try_from(der) {
                if !matches!(
                    info.algorithm.oid.to_string().as_str(),
                    "1.2.840.113549.1.1.1" | "1.2.840.10045.2.1" | "1.3.101.112"
                ) {
                    entry.reason = Some(Reason::Unsupported);
                }
            }
        } else if label == "PUBLIC KEY" {
            if let Ok(info) = SubjectPublicKeyInfoRef::try_from(der) {
                if !matches!(
                    info.algorithm.oid.to_string().as_str(),
                    "1.2.840.113549.1.1.1" | "1.2.840.10045.2.1" | "1.3.101.112"
                ) {
                    entry.reason = Some(Reason::Unsupported);
                }
            }
        }
    } else if let Some(algorithm) = legacy_encrypted(text) {
        entry.kind = Kind::Private;
        entry.status = Status::Locked;
        entry.reason = None;
        entry.algorithm = algorithm.map(String::from);
    }
}

pub(super) fn public(text: &str) -> Option<KeyData> {
    let (label, doc) = SecretDocument::from_pem(text).ok()?;
    decode(label, doc.as_bytes()).map(|(_, key)| key)
}

fn decode(label: &str, der: &[u8]) -> Option<(Kind, KeyData)> {
    let key = match label {
        "RSA PRIVATE KEY" => rsa_private(der)?,
        "EC PRIVATE KEY" => ec_private(der)?,
        "PRIVATE KEY" => {
            let info = PrivateKeyInfo::try_from(der).ok()?;
            match info.algorithm.oid.to_string().as_str() {
                "1.2.840.113549.1.1.1" => rsa_private(info.private_key)?,
                "1.2.840.10045.2.1" => ec_private(info.private_key)?,
                "1.3.101.112" => {
                    let signing = SigningKey::from_pkcs8_der(der).ok()?;
                    KeyData::Ed25519(Ed25519PublicKey(signing.verifying_key().to_bytes()))
                }
                _ => return None,
            }
        }
        "RSA PUBLIC KEY" => return Some((Kind::Public, rsa_public(der)?)),
        "PUBLIC KEY" => {
            let info = SubjectPublicKeyInfoRef::try_from(der).ok()?;
            let bytes = info.subject_public_key.as_bytes()?;
            let key = match info.algorithm.oid.to_string().as_str() {
                "1.2.840.113549.1.1.1" => rsa_public(bytes)?,
                "1.2.840.10045.2.1" => KeyData::Ecdsa(EcdsaPublicKey::from_sec1_bytes(bytes).ok()?),
                "1.3.101.112" => KeyData::Ed25519(Ed25519PublicKey(bytes.try_into().ok()?)),
                _ => return None,
            };
            return Some((Kind::Public, key));
        }
        _ => return None,
    };
    Some((Kind::Private, key))
}

fn ec_private(der: &[u8]) -> Option<KeyData> {
    let public = match sec1::EcPrivateKey::try_from(der) {
        Ok(key) => key.public_key?,
        Err(_) => explicit_ec_public(der)?,
    };
    Some(KeyData::Ecdsa(
        EcdsaPublicKey::from_sec1_bytes(public).ok()?,
    ))
}

// Some ssh-keygen versions emit explicit EC parameters instead of a curve OID.
fn explicit_ec_public(der: &[u8]) -> Option<&[u8]> {
    use pkcs8::der::{
        Decode, Reader, TagMode, TagNumber,
        asn1::{AnyRef, BitStringRef, ContextSpecific, OctetStringRef},
    };

    let (version, private, parameters, public) = AnyRef::from_der(der)
        .ok()?
        .sequence(|r| {
            Ok((
                r.decode::<u8>()?,
                r.decode::<OctetStringRef>()?,
                ContextSpecific::<AnyRef>::decode_explicit(r, TagNumber::N0)?,
                r.context_specific::<BitStringRef>(TagNumber::N1, TagMode::Explicit)?,
            ))
        })
        .ok()?;
    if version != 1 || private.as_bytes().is_empty() || parameters.is_none() {
        return None;
    }
    public?.as_bytes()
}

fn rsa_private(der: &[u8]) -> Option<KeyData> {
    let key = pkcs1::RsaPrivateKey::try_from(der).ok()?;
    rsa(key.modulus.as_bytes(), key.public_exponent.as_bytes())
}

fn rsa_public(der: &[u8]) -> Option<KeyData> {
    let key = pkcs1::RsaPublicKey::try_from(der).ok()?;
    rsa(key.modulus.as_bytes(), key.public_exponent.as_bytes())
}

fn rsa(n: &[u8], e: &[u8]) -> Option<KeyData> {
    Some(KeyData::Rsa(RsaPublicKey {
        e: Mpint::from_positive_bytes(e).ok()?,
        n: Mpint::from_positive_bytes(n).ok()?,
    }))
}

// Traditional encrypted PEM has headers outside the DER payload.
fn legacy_encrypted(text: &str) -> Option<Option<&'static str>> {
    let mut lines = text.lines();
    let label = lines
        .next()?
        .strip_prefix("-----BEGIN ")?
        .strip_suffix("-----")?;
    let algorithm = match label {
        "RSA PRIVATE KEY" => Some("ssh-rsa"),
        "EC PRIVATE KEY" => None,
        "DSA PRIVATE KEY" => Some("ssh-dss"),
        _ => return None,
    };
    if lines.next()? != "Proc-Type: 4,ENCRYPTED" {
        return None;
    }
    let (cipher, iv) = lines.next()?.strip_prefix("DEK-Info: ")?.split_once(',')?;
    let block = match cipher {
        "AES-128-CBC" | "AES-192-CBC" | "AES-256-CBC" => 16,
        "DES-EDE3-CBC" | "DES-CBC" => 8,
        _ => return None,
    };
    if iv.len() != block * 2
        || !iv.bytes().all(|b| b.is_ascii_hexdigit())
        || !lines.next()?.is_empty()
        || lines.next_back()? != format!("-----END {label}-----")
    {
        return None;
    }
    let bytes = STANDARD.decode(lines.collect::<String>()).ok()?;
    (!bytes.is_empty() && bytes.len() % block == 0).then_some(algorithm)
}
