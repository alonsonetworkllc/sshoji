use super::types::{HostBlock, Kind};
use std::path::{Component, Path, PathBuf};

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
            Some(c) if *c == b'?' || *c == alias[j] => {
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

pub(crate) fn applies(block: &HostBlock, alias: &str) -> bool {
    let mut positive = block.kind == Kind::Global;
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

pub(crate) fn literal_path(home: &Path, value: &str) -> Option<PathBuf> {
    if value.contains(['%', '*', '?']) || value.contains("${") {
        return None;
    }
    let path = match value.strip_prefix("~/") {
        Some(relative) if !Path::new(relative).has_root() => home.join(relative),
        Some(_) => return None,
        None => PathBuf::from(value),
    };
    if !path.is_absolute() || path.components().any(|c| c == Component::ParentDir) {
        return None;
    }
    Some(path.components().collect())
}
