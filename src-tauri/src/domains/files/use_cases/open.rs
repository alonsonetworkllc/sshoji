use crate::domains::{
    connections::{Outcome, planner, transport, use_cases::unlock_key::Passphrases},
    files::{
        disk::{Disk, local::Local, remote::Remote},
        locations::Locations,
        types::{Opened, Place},
    },
    hosts::use_cases::read,
};
use std::{path::Path, sync::Arc, time::Duration};

/// How long one request may take before the server counts as gone.
const STALL: Duration = Duration::from_secs(30);

pub fn execute(
    locations: &Locations,
    passphrases: &Passphrases,
    home: &Path,
    place: &Place,
) -> Result<Opened, Outcome> {
    let (disk, start): (Arc<dyn Disk>, _) = match place {
        Place::Local => (Arc::new(Local), home.to_owned()),
        Place::Host {
            revision,
            row,
            path,
        } => {
            let report = read::execute(home);
            let plan = planner::plan(home, &report, revision, *row, path.as_deref())?;
            let connection = transport::authenticated_session(home, &plan, passphrases)?;
            let remote = Remote::open(connection, STALL)?;
            let start = remote
                .resolve(Path::new("."))
                .map_err(|_| Outcome::Unsupported)?;
            (Arc::new(remote), start)
        }
    };
    Ok(Opened {
        id: locations.add(disk).ok_or(Outcome::Unsupported)?,
        home: start.to_string_lossy().into_owned(),
    })
}
