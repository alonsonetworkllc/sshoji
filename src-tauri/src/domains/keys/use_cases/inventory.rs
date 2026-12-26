use crate::domains::hosts::selection::literal_path;
use std::collections::BTreeMap;
use std::io::{self, ErrorKind};
use std::path::{Path, PathBuf};

use super::super::{probe, types::*};
use crate::domains::hosts::types::{HostReport, Kind as BlockKind, Name};

mod mappings;
#[cfg(test)]
mod tests;

/// Inspect exact identities, files chosen this session and saved folders.
pub fn execute(
    home: &Path,
    report: &HostReport,
    files: &[PathBuf],
    folders: &[String],
) -> Inventory {
    let mut scan = Scan {
        home,
        keys: BTreeMap::new(),
        unresolved: BTreeMap::new(),
        remaining: 4096,
        partial: !report.diagnostics.is_empty(),
    };
    for block in &report.blocks {
        for setting in &block.settings {
            if setting.name == Name::IdentityFile && !setting.value.eq_ignore_ascii_case("none") {
                scan.declaration(&setting.value);
            }
        }
    }
    for path in files {
        scan.file(path, true);
    }
    scan.tree(&home.join(".ssh"), 0, true);
    let folders = folders
        .iter()
        .map(|label| {
            let path = match label.strip_prefix("~/") {
                Some(relative) => home.join(relative),
                None => PathBuf::from(label),
            };
            let missing = !path.is_dir();
            if !missing {
                scan.tree(&path, 0, false);
            }
            KeyFolder {
                path: label.clone(),
                missing,
            }
        })
        .collect();
    scan.partial |= !mappings::attach(home, report, &mut scan.keys, &mut scan.unresolved);
    Inventory {
        revision: report.revision.clone(),
        keys: scan
            .keys
            .into_values()
            .chain(scan.unresolved.into_values())
            .collect(),
        partial: scan.partial,
        folders,
    }
}

struct Scan<'a> {
    home: &'a Path,
    keys: BTreeMap<String, KeyEntry>,
    unresolved: BTreeMap<String, KeyEntry>,
    remaining: usize,
    partial: bool,
}

/// OpenSSH keeps agent sockets in ~/.ssh/agent. They hold no key, so skipping one loses nothing.
#[cfg(unix)]
fn is_socket(path: &Path) -> bool {
    use std::os::unix::fs::FileTypeExt;

    path.symlink_metadata()
        .is_ok_and(|meta| meta.file_type().is_socket())
}

#[cfg(not(unix))]
fn is_socket(_: &Path) -> bool {
    false
}

pub(crate) fn display(home: &Path, path: &Path) -> Option<String> {
    match path.strip_prefix(home) {
        Ok(relative) => {
            let label = format!("~/{}", relative.to_str()?);
            #[cfg(windows)]
            let label = label.replace('\\', "/");
            Some(label)
        }
        Err(_) => Some(path.to_str()?.to_owned()),
    }
}

impl Scan<'_> {
    fn declaration(&mut self, value: &str) {
        if let Some(path) = literal_path(self.home, value) {
            self.file(&path, true);
        } else if self.remaining > 0 {
            if !self.unresolved.contains_key(value) {
                self.remaining -= 1;
                self.unresolved.insert(
                    value.into(),
                    KeyEntry {
                        path: value.into(),
                        kind: Kind::Unknown,
                        status: Status::Unresolved,
                        reason: Some(Reason::Unresolved),
                        algorithm: None,
                        fingerprint: None,
                        links: Vec::new(),
                    },
                );
            }
        } else {
            self.partial = true;
        }
    }

    fn file(&mut self, path: &Path, exact: bool) {
        let Some(label) = display(self.home, path) else {
            self.partial = true;
            return;
        };
        if exact && self.keys.contains_key(&label) {
            return;
        }
        if self.remaining == 0 {
            self.partial = true;
            return;
        }
        self.remaining -= 1;
        if !exact && self.keys.contains_key(&label) {
            return;
        }
        let entry = probe::inspect(path, label.clone());
        if exact || entry.kind != Kind::Unknown {
            self.keys.insert(label, entry);
        } else if entry.status != Status::Invalid {
            self.partial = true;
        }
    }

    fn tree(&mut self, path: &Path, depth: usize, optional: bool) {
        if self.remaining == 0 {
            self.partial = true;
            return;
        }
        if depth > 16 {
            self.remaining -= 1;
            self.partial = true;
            return;
        }
        match probe::directory(path) {
            Ok(dir) => {
                self.remaining -= 1;
                let result = dir.entries(|name| {
                    if name == "." || name == ".." {
                        return Ok(());
                    }
                    if self.remaining == 0 {
                        return Err(io::Error::other("inventory limit"));
                    }
                    self.tree(&path.join(name), depth + 1, false);
                    Ok(())
                });
                self.partial |= result.is_err();
            }
            Err(err) if optional && err.kind() == ErrorKind::NotFound => (),
            Err(err) if depth > 0 && err.kind() == ErrorKind::NotADirectory => {
                if is_socket(path) {
                    self.remaining -= 1;
                } else {
                    self.file(path, false)
                }
            }
            Err(_) => {
                self.remaining -= 1;
                self.partial = true;
            }
        }
    }
}
