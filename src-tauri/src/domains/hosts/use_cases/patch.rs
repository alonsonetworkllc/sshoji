use std::net::Ipv6Addr;

use super::super::repositories::config::BYTE_LIMIT;

use super::super::types::{
    DiffKind, DiffLine, EditError, EditReason, HostBlock, HostDraft, HostReport, Kind, Name, Source,
};
use super::read::syntax::argument_len;

#[cfg(test)]
mod tests;

/// Replacement source and the directive-only preview for one host.
pub struct Change {
    pub text: String,
    pub diff: Vec<DiffLine>,
    pub line: usize,
}

/// Check the declaration itself, independent of file safety and other blocks.
pub fn reason(block: &HostBlock) -> Option<EditReason> {
    if block.kind != Kind::Host || !block.conditions.is_empty() {
        return Some(EditReason::Conditional);
    }
    if block
        .settings
        .iter()
        .any(|setting| setting.file != block.file)
    {
        return Some(EditReason::Ambiguous);
    }
    None
}

fn valid_name(value: &str, extra: &str) -> bool {
    value.len() <= 255
        && !value.starts_with('-')
        && value.bytes().any(|c| c.is_ascii_alphanumeric())
        && value
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "._-".contains(c) || extra.contains(c))
}

// ssh_config(5), TOKENS and ENVIRONMENT VARIABLES. Never expand either here.
pub(super) fn valid_expansions(path: &str) -> bool {
    let mut chars = path.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '%' if !chars
                .next()
                .is_some_and(|token| "%CdhijkLlnpru".contains(token)) =>
            {
                return false;
            }
            '$' if chars.next_if_eq(&'{').is_some() => {
                if !chars
                    .next()
                    .is_some_and(|c| c.is_ascii_alphabetic() || c == '_')
                {
                    return false;
                }
                while chars
                    .next_if(|c| c.is_ascii_alphanumeric() || *c == '_')
                    .is_some()
                {}
                if chars.next() != Some('}') {
                    return false;
                }
            }
            _ => (),
        }
    }
    true
}

fn same_header(target: Option<&HostBlock>, alias: &str) -> bool {
    target.is_some_and(|host| match host.aliases.as_slice() {
        [original] => original == alias,
        aliases => aliases.join(" ") == alias,
    })
}

fn validate(draft: &HostDraft, target: Option<&HostBlock>) -> Result<(), EditError> {
    let host = |s: &str| valid_name(s, "") || s.parse::<Ipv6Addr>().is_ok();
    let unchanged = |name, value: &str| {
        target.is_some_and(|block| {
            block
                .settings
                .iter()
                .any(|s| s.name == name && s.value == value)
        })
    };
    let pattern = draft.alias.contains(['*', '?'])
        && draft.alias.len() <= 255
        && !draft.alias.starts_with('-')
        && draft
            .alias
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._-*?".contains(&b));
    if !same_header(target, &draft.alias)
        && (target.is_some_and(|block| block.aliases.len() > 1) || !(host(&draft.alias) || pattern))
    {
        return Err(EditError::InvalidAlias);
    }
    if !(draft.destination.is_empty() && (target.is_some() || pattern))
        && !host(&draft.destination)
        && !unchanged(Name::HostName, &draft.destination)
    {
        return Err(EditError::InvalidDestination);
    }
    if !draft.user.is_empty()
        && !valid_name(&draft.user, "+@")
        && !unchanged(Name::User, &draft.user)
    {
        return Err(EditError::InvalidUser);
    }
    if !draft.port.is_empty()
        && !unchanged(Name::Port, &draft.port)
        && (draft.port.len() > 5
            || !draft.port.bytes().all(|b| b.is_ascii_digit())
            || !matches!(draft.port.parse::<u16>(), Ok(1..)))
    {
        return Err(EditError::InvalidPort);
    }
    if draft.identities.len() > 100
        || draft.identities.iter().any(|path| {
            path.len() > 4096
                || path.trim().is_empty()
                || path.contains(['\u{2028}', '\u{2029}'])
                || path.contains("PRIVATE KEY-----")
                || path.chars().any(char::is_control)
                || !valid_expansions(path)
        })
    {
        return Err(EditError::InvalidIdentity);
    }
    Ok(())
}

fn push_value(output: &mut String, value: &str, original: &str) {
    let quote = if original.starts_with('\'') && original.ends_with('\'') {
        '\''
    } else if original.starts_with('"') || value.contains([' ', '#', '\'', '"', '\\', '=']) {
        '"'
    } else {
        output.push_str(value);
        return;
    };
    output.push(quote);
    for c in value.chars() {
        if c == quote || c == '\\' {
            output.push('\\');
        }
        output.push(c);
    }
    output.push(quote);
}

impl Change {
    fn add(&mut self, start: usize, line: usize) -> Result<(), EditError> {
        let text = &self.text[start..];
        if text.trim_start().len() > 8192 {
            return Err(EditError::Limit);
        }
        self.diff.push(DiffLine {
            kind: DiffKind::Add,
            line,
            text: text.into(),
        });
        Ok(())
    }

    fn replace(
        &mut self,
        raw: &str,
        old_line: usize,
        new_line: usize,
        value: &str,
    ) -> Result<bool, EditError> {
        let directive = raw.trim_start();
        let end = directive.find([' ', '\t', '=']).ok_or(EditError::Unsafe)?;
        let rest = directive[end..].trim_start();
        let rest = rest.strip_prefix('=').unwrap_or(rest).trim_start();
        let len = argument_len(rest.trim_end_matches(['\r', '\n']), |_| {})
            .map_err(|_| EditError::Unsafe)?;
        let prefix = &raw[..raw.len() - rest.len()];
        let suffix = &rest[len..];
        self.diff.push(DiffLine {
            kind: DiffKind::Remove,
            line: old_line,
            text: raw[..prefix.len() + len].into(),
        });
        if value.is_empty() {
            let comment = suffix.trim_start();
            if !comment.starts_with('#') {
                return Ok(false);
            }
            self.text.push_str(&raw[..raw.len() - directive.len()]);
            self.text.push_str(comment);
        } else {
            let start = self.text.len();
            self.text.push_str(prefix);
            push_value(&mut self.text, value, &rest[..len]);
            self.add(start, new_line)?;
            self.text.push_str(suffix);
            if self.text[start..].trim().len() > 8192 {
                return Err(EditError::Limit);
            }
        }
        Ok(true)
    }
}

/// Patch an approved source in place or append a new unconditional Host at EOF.
pub fn apply(
    report: &HostReport,
    source: &Source,
    target: Option<&HostBlock>,
    draft: &HostDraft,
) -> Result<Change, EditError> {
    validate(draft, target)?;
    if !same_header(target, &draft.alias)
        && report.blocks.iter().any(|block| {
            !target.is_some_and(|host| host.file == block.file && host.line == block.line)
                && block
                    .aliases
                    .iter()
                    .any(|alias| alias.eq_ignore_ascii_case(&draft.alias))
        })
    {
        return Err(EditError::Collision);
    }
    render(report, source, target, draft)
}

// An unfinished new form can be opened in the directive editor, but cannot bypass preview.
pub(super) fn initial(draft: &HostDraft) -> Result<String, EditError> {
    let empty = Source {
        path: Default::default(),
        id: None,
        text: String::new(),
    };
    render(&HostReport::default(), &empty, None, draft).map(|change| change.text)
}

fn render(
    report: &HostReport,
    source: &Source,
    target: Option<&HostBlock>,
    draft: &HostDraft,
) -> Result<Change, EditError> {
    let other_bytes = report
        .sources
        .iter()
        .filter(|entry| entry.path != source.path)
        .map(|entry| entry.text.len())
        .sum::<usize>();
    let budget = BYTE_LIMIT - other_bytes;
    let text = source.text.as_str();
    let mut change = Change {
        text: String::with_capacity(text.len()),
        diff: Vec::new(),
        line: 1,
    };
    let mut destination = draft.destination.as_str();
    let mut user = draft.user.as_str();
    let mut port = draft.port.as_str();
    let mut identities = draft.identities.iter().map(String::as_str);
    let mut indent = "    ";
    let mut eol = if text
        .split_once('\n')
        .is_some_and(|(first, _)| first.ends_with('\r'))
    {
        "\r\n"
    } else {
        "\n"
    };
    let mut line = 1;
    let mut tail = text;
    if let Some(host) = target {
        change.line = host.line;
        // The common fields edit the first declaration. The block editor exposes every occurrence.
        let mut scalars = [false; 3];
        let mut settings = host
            .settings
            .iter()
            .filter(|setting| {
                let index = match setting.name {
                    Name::HostName => 0,
                    Name::User => 1,
                    Name::Port => 2,
                    Name::IdentityFile => return true,
                };
                !std::mem::replace(&mut scalars[index], true)
            })
            .peekable();
        for (index, raw) in text.split_inclusive('\n').enumerate() {
            let old_line = index + 1;
            tail = &tail[raw.len()..];
            let pair = if old_line == host.line {
                if raw.ends_with('\n') {
                    eol = if raw.ends_with("\r\n") { "\r\n" } else { "\n" };
                }
                (host.aliases.len() == 1).then(|| (host.aliases[0].as_str(), draft.alias.as_str()))
            } else if let Some(setting) = settings.next_if(|s| s.line == old_line) {
                indent = &raw[..raw.len() - raw.trim_start().len()];
                let next = match setting.name {
                    Name::HostName => std::mem::take(&mut destination),
                    Name::User => std::mem::take(&mut user),
                    Name::Port => std::mem::take(&mut port),
                    Name::IdentityFile => identities.next().unwrap_or_default(),
                };
                Some((setting.value.as_str(), next))
            } else {
                None
            };
            if let Some((old, new)) = pair
                && old != new
            {
                if change.replace(raw, old_line, line, new)? {
                    line += 1;
                }
            } else {
                change.text.push_str(raw);
                line += 1;
            }
            if old_line >= host.line && settings.peek().is_none() {
                break;
            }
        }
    } else {
        change.text.push_str(text);
        line += text.lines().count();
        if !text.is_empty() {
            if !text.ends_with('\n') {
                change.text.push_str(eol);
            }
            change.text.push_str(eol);
            line += 1;
        }
        change.line = line;
        let start = change.text.len();
        change.text.push_str("Host ");
        change.text.push_str(&draft.alias);
        change.add(start, line)?;
        change.text.push_str(eol);
        line += 1;
        tail = "";
    }
    let preserve_unterminated = target.is_some() && tail.is_empty() && !text.ends_with('\n');
    let fields = [("HostName", destination), ("User", user), ("Port", port)];
    for (key, value) in fields
        .into_iter()
        .chain(identities.map(|s| ("IdentityFile", s)))
    {
        if value.is_empty() {
            continue;
        }
        if !change.text.ends_with('\n') {
            change.text.push_str(eol);
        }
        if change.text.len() + indent.len() + key.len() + 1 + value.len() + tail.len() > budget {
            return Err(EditError::Limit);
        }
        let start = change.text.len();
        change.text.push_str(indent);
        change.text.push_str(key);
        change.text.push(' ');
        push_value(&mut change.text, value, "");
        change.add(start, line)?;
        if !preserve_unterminated {
            change.text.push_str(eol);
        }
        line += 1;
    }
    if change.diff.is_empty() {
        return Err(EditError::NoChanges);
    }
    if change.text.len() + tail.len() > budget {
        return Err(EditError::Limit);
    }
    change.text.push_str(tail);
    Ok(change)
}
