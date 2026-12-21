use super::*;
use crate::domains::hosts::types::HostBlock;

const DEFAULTS: &[&str] = &[
    "~/.ssh/id_rsa",
    "~/.ssh/id_ecdsa",
    "~/.ssh/id_ecdsa_sk",
    "~/.ssh/id_ed25519",
    "~/.ssh/id_ed25519_sk",
    "~/.ssh/id_xmss",
];

// OpenSSH Host uses only '*' and '?', not filesystem character classes.
fn matches(pattern: &str, alias: &str) -> bool {
    let (pattern, alias) = (pattern.as_bytes(), alias.as_bytes());
    let (mut i, mut j) = (0, 0);
    let mut star = None;
    while j < alias.len() {
        match pattern.get(i) {
            Some(b'*') => {
                i += 1;
                star = Some((i, j));
            }
            Some(c) if *c == b'?' || c.eq_ignore_ascii_case(&alias[j]) => {
                i += 1;
                j += 1;
            }
            _ => {
                let Some((resume, start)) = star else {
                    return false;
                };
                i = resume;
                j = start + 1;
                star = Some((i, j));
            }
        }
    }
    pattern[i..].iter().all(|&c| c == b'*')
}

fn applies(block: &HostBlock, alias: &str) -> bool {
    let mut positive = block.kind == BlockKind::Global;
    for pattern in &block.aliases {
        if let Some(excluded) = pattern.strip_prefix('!') {
            if matches(excluded, alias) {
                return false;
            }
        } else {
            positive |= matches(pattern, alias);
        }
    }
    positive
}

fn identities(block: &HostBlock) -> impl Iterator<Item = &str> {
    block
        .settings
        .iter()
        .filter(|s| s.name == Name::IdentityFile)
        .map(|s| s.value.as_str())
}

struct Links<'a> {
    home: &'a Path,
    keys: &'a mut BTreeMap<String, KeyEntry>,
    unresolved: &'a mut BTreeMap<String, KeyEntry>,
    bytes: usize,
    comparisons: usize,
}

impl Links<'_> {
    fn applies(&mut self, block: &HostBlock, alias: &str) -> Option<bool> {
        self.comparisons = self.comparisons.checked_sub(1 + block.aliases.len())?;
        Some(applies(block, alias))
    }

    fn add(&mut self, row: usize, alias: &str, origin: Origin, declared: &str) -> Option<()> {
        self.comparisons = self.comparisons.checked_sub(1)?;
        if declared.eq_ignore_ascii_case("none") {
            return Some(());
        }
        self.bytes = self.bytes.checked_sub(96 + alias.len() + declared.len())?;
        let label = resolve(self.home, declared).and_then(|path| display(self.home, &path));
        let entry = match label {
            Some(label) => self.keys.get_mut(&label),
            None => self.unresolved.get_mut(declared),
        };
        if let Some(entry) = entry {
            entry.links.push(KeyLink {
                row,
                alias: alias.into(),
                origin,
                declared: declared.into(),
            });
        }
        Some(())
    }

    fn map(&mut self, report: &HostReport) -> Option<()> {
        let sources: Vec<_> = report
            .blocks
            .iter()
            .enumerate()
            .filter(|(_, block)| identities(block).next().is_some())
            .collect();
        for &(row, block) in &sources {
            let origin = if block.conditions.is_empty() {
                Origin::Explicit
            } else {
                Origin::Conditional
            };
            for declared in identities(block) {
                if block.aliases.is_empty() {
                    let label = if block.kind == BlockKind::Global {
                        "*".into()
                    } else {
                        format!("Match {}", block.conditions.join(" "))
                    };
                    self.add(row, &label, origin, declared)?;
                }
                for alias in &block.aliases {
                    if !alias.starts_with('!')
                        && (alias.contains(['*', '?']) || self.applies(block, alias)?)
                    {
                        self.add(row, alias, origin, declared)?;
                    }
                }
            }
        }
        for (row, target) in report.blocks.iter().enumerate() {
            for alias in &target.aliases {
                if alias.starts_with('!')
                    || alias.contains(['*', '?'])
                    || !self.applies(target, alias)?
                {
                    continue;
                }
                let mut configured = false;
                for &(source_row, source) in &sources {
                    if !self.applies(source, alias)? {
                        continue;
                    }
                    let origin = if source.conditions.is_empty() {
                        configured = true;
                        Origin::Inherited
                    } else {
                        Origin::Conditional
                    };
                    if source_row != row {
                        for declared in identities(source) {
                            self.add(row, alias, origin, declared)?;
                        }
                    }
                }
                if !configured {
                    for &path in DEFAULTS {
                        if self.keys.contains_key(path) {
                            self.add(row, alias, Origin::Default, path)?;
                        }
                    }
                }
            }
        }
        Some(())
    }
}

pub(super) fn attach(
    home: &Path,
    report: &HostReport,
    keys: &mut BTreeMap<String, KeyEntry>,
    unresolved: &mut BTreeMap<String, KeyEntry>,
) -> bool {
    Links {
        home,
        keys,
        unresolved,
        bytes: 4 * 1024 * 1024,
        comparisons: 2_000_000,
    }
    .map(report)
    .is_some()
}
