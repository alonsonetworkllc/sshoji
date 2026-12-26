use std::path::Path;
use std::sync::Mutex;

use super::super::{
    Outcome, TrustError,
    known_hosts::{self, ServerKey},
};

/// The last key each address presented. Trusting one keeps it, because Files or another host may
/// still be offering the same server.
#[derive(Default)]
pub struct Offers(Mutex<Vec<ServerKey>>);

impl Offers {
    pub fn remember(&self, outcome: &Outcome) {
        if let (Outcome::UnknownHost(server), Ok(mut offers)) = (outcome, self.0.lock()) {
            offers.retain(|offer| offer.address != server.address);
            offers.push(server.clone());
        }
    }
}

/// Trusts a key only if it is the last one that address presented.
pub fn execute(
    offers: &Offers,
    home: &Path,
    address: &str,
    fingerprint: &str,
) -> Result<(), TrustError> {
    let offers = offers.0.lock().map_err(|_| TrustError::Failed)?;
    let server = offers
        .iter()
        .find(|offer| offer.address == address && offer.fingerprint == fingerprint)
        .ok_or(TrustError::Expired)?;
    known_hosts::add(home, server)
}
