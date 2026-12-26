use std::collections::HashSet;

use serde::Serialize;

pub(super) const MARKER: &str = "sshoji-accounts";

/// How the signed-in user may act for other users.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(super) enum Access {
    Own,
    Root,
    Sudo,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Account {
    pub name: String,
    pub home: String,
    /// Its shell accepts a login.
    pub login: bool,
    /// The user sshoji signed in as.
    pub current: bool,
    pub installable: bool,
}

/// Reads the answer to `remote::ACCOUNTS`, which may follow a greeting.
pub(super) fn parse(output: &[u8]) -> Option<(Access, Vec<Account>)> {
    let mut lines = output
        .split(|byte| *byte == b'\n')
        .map(|line| std::str::from_utf8(line).unwrap_or_default())
        .skip_while(|line| *line != MARKER)
        .skip(1);
    let (own, home, shell) = (lines.next()?, lines.next()?, lines.next()?);
    let access = match lines.next()? {
        "own" => Access::Own,
        "root" => Access::Root,
        "sudo" => Access::Sudo,
        _ => return None,
    };
    let account = |name: &str, home: &str, shell: &str| {
        let current = name == own;
        (plain(name) && !name.starts_with(['-', '+', '#']) && safe_home(home)).then(|| Account {
            name: name.into(),
            home: home.into(),
            login: accepts_login(shell),
            current,
            installable: current || access != Access::Own,
        })
    };
    let mut seen = HashSet::new();
    let mut accounts: Vec<_> = lines
        .filter_map(|line| {
            let fields: Vec<_> = line.split(':').collect();
            let [name, _, uid, _, _, home, shell] = fields[..] else {
                return None;
            };
            uid.parse::<u32>().ok()?;
            account(name, home, shell).filter(|_| seen.insert(name))
        })
        .collect();
    // Directory services can hide the user from the list, and macOS keeps users elsewhere.
    if !accounts.iter().any(|account| account.current) {
        accounts.push(account(own, home, shell)?);
    }
    accounts.sort_by(|a, b| (!a.current, &a.name).cmp(&(!b.current, &b.name)));
    Some((access, accounts))
}

fn plain(value: &str) -> bool {
    !value.is_empty() && !value.chars().any(char::is_control)
}

fn safe_home(home: &str) -> bool {
    plain(home) && home.starts_with('/') && !home.split('/').any(|part| part == "..")
}

fn accepts_login(shell: &str) -> bool {
    let program = shell.rsplit('/').next().unwrap_or_default();
    !matches!(
        program,
        "nologin" | "false" | "true" | "sync" | "shutdown" | "halt"
    )
}
