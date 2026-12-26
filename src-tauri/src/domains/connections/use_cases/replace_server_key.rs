use std::path::Path;

use super::super::{TrustError, known_hosts};
use super::trust_server::Offers;

/// Replaces the saved keys of a server with the last one its address presented, after a review.
pub fn execute(
    offers: &Offers,
    home: &Path,
    address: &str,
    fingerprint: &str,
) -> Result<(), TrustError> {
    let offers = offers.0.lock().map_err(|_| TrustError::Failed)?;
    let offer = offers
        .iter()
        .find(|offer| offer.server.address == address && offer.server.fingerprint == fingerprint)
        .ok_or(TrustError::Expired)?;
    // A server that was unknown has nothing to replace, and the user reviewed no saved key.
    let replaced = offer.replaced.as_ref().ok_or(TrustError::Expired)?;
    known_hosts::replace(home, &offer.server, replaced)
}
