use std::path::Path;
use std::sync::Mutex;

use super::super::{
    Outcome, TrustError,
    known_hosts::{self, ServerKey},
};

/// The last key each address presented. Trusting one keeps it, because Files or another host may
/// still be offering the same server.
#[derive(Default)]
pub struct Offers(pub(super) Mutex<Vec<Offer>>);

pub(super) struct Offer {
    pub(super) server: ServerKey,
    /// The known_hosts lines the user reviewed. None for a server without a saved key.
    pub(super) replaced: Option<Vec<String>>,
}

impl Offers {
    pub fn remember(&self, outcome: &Outcome) {
        let offer = match outcome {
            Outcome::UnknownHost(server) => Offer {
                server: server.clone(),
                replaced: None,
            },
            Outcome::ChangedHostKey(changed) => Offer {
                server: changed.server.clone(),
                replaced: Some(changed.lines.clone()),
            },
            _ => return,
        };
        if let Ok(mut offers) = self.0.lock() {
            offers.retain(|old| old.server.address != offer.server.address);
            offers.push(offer);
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
    let offer = offers
        .iter()
        .find(|offer| {
            offer.replaced.is_none()
                && offer.server.address == address
                && offer.server.fingerprint == fingerprint
        })
        .ok_or(TrustError::Expired)?;
    known_hosts::add(home, &offer.server)
}
