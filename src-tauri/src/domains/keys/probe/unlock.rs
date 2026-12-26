use openssl::pkey::PKey;
use ssh_key::{Cipher, LineEnding, PrivateKey};
use zeroize::Zeroizing;

#[derive(Debug, PartialEq)]
pub(crate) enum Locked {
    WrongPassphrase,
    Unsupported,
}

/// The same private key without its passphrase, for libssh2 to read from memory.
pub(crate) fn unlock(text: &str, passphrase: &str) -> Result<Zeroizing<String>, Locked> {
    if text.starts_with("-----BEGIN OPENSSH PRIVATE KEY-----") {
        let key = PrivateKey::from_openssh(super::rewrap(text).as_bytes())
            .map_err(|_| Locked::Unsupported)?;
        if matches!(
            key.cipher(),
            Cipher::Aes128Gcm | Cipher::Aes256Gcm | Cipher::ChaCha20Poly1305 | Cipher::TDesCbc
        ) {
            return Err(Locked::Unsupported);
        }
        return key
            .decrypt(passphrase)
            .map_err(|_| Locked::WrongPassphrase)?
            .to_openssh(LineEnding::LF)
            .map_err(|_| Locked::Unsupported);
    }
    let key = PKey::private_key_from_pem_passphrase(text.as_bytes(), passphrase.as_bytes())
        .map_err(|error| {
            // Old ciphers such as DES. A wrong passphrase can also end in "unsupported", but then
            // it is the decoder that says so.
            let old = error.errors().iter().any(|error| {
                error.library() == Some("digital envelope routines")
                    && error.reason() == Some("unsupported")
            });
            if old {
                Locked::Unsupported
            } else {
                Locked::WrongPassphrase
            }
        })?;
    let pem = key
        .private_key_to_pem_pkcs8()
        .map_err(|_| Locked::Unsupported)?;
    String::from_utf8(pem)
        .map(Zeroizing::new)
        .map_err(|_| Locked::Unsupported)
}
