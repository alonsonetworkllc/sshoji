use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;

use crate::domains::{
    connections::{
        Outcome, planner,
        transport::{self, Connection},
        use_cases::unlock_key::Passphrases,
    },
    hosts::use_cases::read,
};
use accounts::{Access, Account};
use public::PublicLine;
use remote::Mode;

mod accounts;
#[cfg(all(test, unix))]
mod container_tests;
mod public;
mod remote;
#[cfg(all(test, unix))]
mod tests;

/// How long one request may take before the server counts as gone.
const STALL: Duration = Duration::from_secs(30);

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Failure {
    /// The review was used or closed.
    Expired,
    /// The local file does not hold a single public key sshoji can read.
    Key,
    /// The server does not run the fixed commands.
    Commands,
    NotAllowed,
    Already,
    NoHome,
    Unsafe,
    Linked,
    Unwritable,
    /// The connection ended before the server answered, so the result is unknown.
    Lost,
    Failed,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Problem {
    Connection(Outcome),
    Install(Failure),
}

impl From<Failure> for Problem {
    fn from(failure: Failure) -> Self {
        Self::Install(failure)
    }
}

pub struct Target {
    pub revision: String,
    pub row: usize,
    /// The key that signs in, when the host has several.
    pub identity: Option<String>,
    /// The listed key to install.
    pub key: String,
}

#[derive(Debug, Serialize)]
pub struct Opened {
    pub id: String,
    pub accounts: Vec<Account>,
}

#[derive(Debug, Serialize)]
pub struct Review {
    pub server: String,
    pub address: String,
    pub user: String,
    pub file: String,
    pub algorithm: String,
    pub fingerprint: String,
    pub comment: String,
    pub sudo: bool,
    pub installed: bool,
}

struct Install {
    connection: Connection,
    server: String,
    address: String,
    key: PublicLine,
    access: Access,
    accounts: Vec<Account>,
    reviewed: Mutex<Option<String>>,
}

/// Servers by ID, each kept signed in until its dialog closes.
#[derive(Default)]
pub struct Installs(Mutex<HashMap<String, Arc<Install>>>);

impl Installs {
    /// Signs in and lists the users. Changes nothing on the server.
    pub fn open(
        &self,
        passphrases: &Passphrases,
        home: &Path,
        target: &Target,
        files: &[PathBuf],
        folders: &[String],
    ) -> Result<Opened, Problem> {
        let report = read::execute(home);
        let key = public::find(home, &report, files, folders, &target.key).ok_or(Failure::Key)?;
        let plan = planner::plan(
            home,
            &report,
            &target.revision,
            target.row,
            target.identity.as_deref(),
        )
        .map_err(Problem::Connection)?;
        let connection = transport::authenticated_session(home, &plan, passphrases)
            .map_err(Problem::Connection)?;
        connection.session.set_timeout(STALL.as_millis() as u32);
        let (access, accounts) = remote::accounts(&connection.session)?;
        // The last server of the route. The others are jump servers.
        let address = connection
            .machine
            .rsplit('>')
            .next()
            .unwrap_or_default()
            .to_owned();
        let opened = Opened {
            id: uuid::Uuid::new_v4().to_string(),
            accounts: accounts.clone(),
        };
        let install = Arc::new(Install {
            connection,
            server: report.blocks[target.row].aliases.join(" "),
            address,
            key,
            access,
            accounts,
            reviewed: Mutex::default(),
        });
        self.0
            .lock()
            .map_err(|_| Failure::Failed)?
            .insert(opened.id.clone(), install);
        Ok(opened)
    }

    /// Checks the user's file without changing it.
    pub fn review(&self, id: &str, user: &str) -> Result<Review, Failure> {
        let install = self.find(id)?;
        *install.reviewed.lock().map_err(|_| Failure::Failed)? = None;
        let account = install.account(user)?;
        let installed = match install.run(account, Mode::Check) {
            Ok(()) => false,
            Err(Failure::Already) => true,
            Err(failure) => return Err(failure),
        };
        if !installed {
            *install.reviewed.lock().map_err(|_| Failure::Failed)? = Some(user.to_owned());
        }
        Ok(Review {
            server: install.server.clone(),
            address: install.address.clone(),
            user: account.name.clone(),
            file: format!(
                "{}/.ssh/authorized_keys",
                account.home.trim_end_matches('/')
            ),
            algorithm: install.key.algorithm.clone(),
            fingerprint: install.key.fingerprint.clone(),
            comment: install.key.comment.clone(),
            sudo: !account.current && install.access == Access::Sudo,
            installed,
        })
    }

    /// Installs the key for the reviewed user. Each review is good for one attempt.
    pub fn execute(&self, id: &str) -> Result<(), Failure> {
        let install = self.find(id)?;
        let user = install
            .reviewed
            .lock()
            .map_err(|_| Failure::Failed)?
            .take()
            .ok_or(Failure::Expired)?;
        install.run(install.account(&user)?, Mode::Install)
    }

    pub fn close(&self, id: &str) {
        if let Ok(mut open) = self.0.lock() {
            open.remove(id);
        }
    }

    fn find(&self, id: &str) -> Result<Arc<Install>, Failure> {
        self.0
            .lock()
            .map_err(|_| Failure::Failed)?
            .get(id)
            .cloned()
            .ok_or(Failure::Expired)
    }
}

impl Install {
    fn account(&self, user: &str) -> Result<&Account, Failure> {
        self.accounts
            .iter()
            .find(|account| account.name == user && account.installable)
            .ok_or(Failure::NotAllowed)
    }

    fn run(&self, account: &Account, mode: Mode) -> Result<(), Failure> {
        remote::run(
            &self.connection.session,
            &remote::command(self.access, account, mode),
            &self.key.line,
        )
    }
}
