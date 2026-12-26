use std::borrow::Cow;
use std::collections::{HashMap, HashSet};

use super::super::repositories::config::BYTE_LIMIT;
use super::super::types::{
    BlockSession, BlockView, Code, DiffKind, DiffLine, EditError, HostBlock, HostDraft, HostReport,
    Kind, Name, Setting, Source,
};
use super::patch;
use super::read::syntax::{self, Directive};

pub(super) mod options;
use options::validate_options;

#[cfg(test)]
mod tests;

// The reader's output budget doesn't count blank lines and comments, but the diff does.
const MAX_DIFF_LINES: usize = 32_768;

struct Selection<'a> {
    start: usize,
    before: &'a str,
    line: usize,
    separator: &'static str,
}

fn keyword(raw: &str) -> (&str, &str) {
    raw.split_at(raw.find([' ', '\t', '=']).unwrap_or(raw.len()))
}

fn selection<'a>(text: &'a str, target: Option<&HostBlock>) -> Selection<'a> {
    let Some(host) = target else {
        let separator = match text {
            "" => "",
            _ if text.ends_with('\n') => eol(text),
            _ if eol(text) == "\r\n" => "\r\n\r\n",
            _ => "\n\n",
        };
        return Selection {
            start: text.len(),
            before: "",
            line: if text.is_empty() {
                1
            } else {
                text.lines().count() + 2
            },
            separator,
        };
    };
    let start: usize = text
        .split_inclusive('\n')
        .take(host.line - 1)
        .map(str::len)
        .sum();
    let tail = &text[start..];
    let mut offset = 0;
    let mut end = 0;
    for line in tail.split_inclusive('\n') {
        let raw = line.trim();
        let (key, _) = keyword(raw);
        if offset != 0 && (key.eq_ignore_ascii_case("host") || key.eq_ignore_ascii_case("match")) {
            // Leave separator comments and blank lines with the following declaration.
            return Selection {
                start,
                before: &tail[..end],
                line: host.line,
                separator: "",
            };
        }
        offset += line.len();
        if !raw.is_empty() && (!raw.starts_with('#') || line.starts_with([' ', '\t'])) {
            end = offset;
        }
    }
    Selection {
        start,
        before: tail,
        line: host.line,
        separator: "",
    }
}

fn directive(line: &str) -> Result<Directive, EditError> {
    let (key, rest) = keyword(line);
    syntax::parse(&key.to_ascii_lowercase(), rest).map_err(|code| match code {
        Code::Limit => EditError::Limit,
        _ => EditError::InvalidBlock,
    })
}

struct Parsed {
    aliases: Vec<String>,
    draft: HostDraft,
    settings: Vec<Setting>,
}

fn contains_key(text: &str) -> bool {
    text.contains("PRIVATE KEY-----") || text.contains("PuTTY-User-Key-File-")
}

fn parse(text: &str, collect_settings: bool) -> Result<Parsed, EditError> {
    if text.len() > BYTE_LIMIT {
        return Err(EditError::Limit);
    }
    if contains_key(text)
        || text.lines().any(|line| {
            line.chars()
                .any(|c| (c.is_control() && c != '\t') || matches!(c, '\u{2028}' | '\u{2029}'))
        })
    {
        return Err(EditError::InvalidBlock);
    }
    let mut lines = text.lines();
    let header = lines.next().ok_or(EditError::InvalidBlock)?.trim();
    let Directive::Block(Kind::Host, aliases) = directive(header)? else {
        return Err(EditError::InvalidBlock);
    };
    let mut draft = HostDraft {
        alias: aliases.join(" "),
        destination: String::new(),
        user: String::new(),
        port: String::new(),
        identities: Vec::new(),
    };
    let mut settings = Vec::new();
    for (index, raw) in lines.enumerate() {
        let raw = raw.trim();
        if raw.is_empty() || raw.starts_with('#') {
            continue;
        }
        let (name, value) = match directive(raw)? {
            Directive::Setting(name, value) => (name, value),
            Directive::Other(_) => continue,
            Directive::Include(_) | Directive::Block(..) => return Err(EditError::InvalidBlock),
        };
        if collect_settings {
            settings.push(Setting {
                name,
                value: value.clone(),
                file: String::new(),
                line: index + 2,
            });
        }
        match name {
            Name::HostName if draft.destination.is_empty() => draft.destination = value,
            Name::User if draft.user.is_empty() => draft.user = value,
            Name::Port if draft.port.is_empty() => draft.port = value,
            Name::IdentityFile => {
                if value.trim().is_empty() || !patch::valid_expansions(&value) {
                    return Err(EditError::InvalidBlock);
                }
                draft.identities.push(value);
            }
            _ => (),
        }
    }
    Ok(Parsed {
        aliases,
        draft,
        settings,
    })
}

fn check_aliases(
    report: &HostReport,
    target: Option<&HostBlock>,
    aliases: &[String],
) -> Result<(), EditError> {
    if target.is_some_and(|host| host.aliases == aliases) {
        return Ok(());
    }
    let mut original = HashMap::new();
    if let Some(host) = target {
        for alias in &host.aliases {
            *original.entry(alias.to_ascii_lowercase()).or_insert(0usize) += 1;
        }
    }
    let mut added = HashSet::new();
    for alias in aliases {
        let key = alias.to_ascii_lowercase();
        if let Some(count) = original.get_mut(&key) {
            *count = count.checked_sub(1).ok_or(EditError::Collision)?;
        } else if !added.insert(key) {
            return Err(EditError::Collision);
        }
    }
    if !added.is_empty()
        && report
            .blocks
            .iter()
            .flat_map(|host| &host.aliases)
            .any(|alias| added.contains(&alias.to_ascii_lowercase()))
    {
        return Err(EditError::Collision);
    }
    Ok(())
}

fn eol(text: &str) -> &'static str {
    if text
        .split_once('\n')
        .is_some_and(|(first, _)| first.ends_with('\r'))
    {
        "\r\n"
    } else {
        "\n"
    }
}

fn restore_endings(text: &str, before: &str, source: &str) -> String {
    let mixed = before.contains("\r\n")
        && before
            .split_inclusive('\n')
            .any(|line| line.ends_with('\n') && !line.ends_with("\r\n"));
    let fallback = eol(if before.contains('\n') {
        before
    } else {
        source
    });
    let supplied_endings = mixed && text.contains("\r\n");
    let mut old_end = before.len();
    let mut new_end = text.len();
    for (old, new) in before
        .split_inclusive('\n')
        .rev()
        .zip(text.split_inclusive('\n').rev())
    {
        if old.trim_end_matches(['\r', '\n']) != new.trim_end_matches(['\r', '\n']) {
            break;
        }
        old_end -= old.len();
        new_end -= new.len();
    }
    let suffix = &before[old_end..];
    let terminated = !suffix.is_empty() || before.is_empty() || before.ends_with('\n');
    let mut old = before[..old_end].split_inclusive('\n');
    let mut lines = text[..new_end].split_inclusive('\n').peekable();
    let mut result = String::with_capacity(text.len());
    while let Some(raw) = lines.next() {
        let line = raw.trim_end_matches(['\r', '\n']);
        result.push_str(line);
        if lines.peek().is_some() || terminated {
            let previous = old.next();
            // Never transfer a deleted line's terminator to its new occupant.
            let ending = match previous {
                _ if supplied_endings && raw.ends_with('\n') => eol(raw),
                Some(s) if mixed && s.trim_end_matches(['\r', '\n']) != line => eol(raw),
                Some(s) if s.ends_with('\n') => eol(s),
                _ => fallback,
            };
            result.push_str(ending);
        }
    }
    result.push_str(suffix);
    result
}

fn overlay(
    text: String,
    target: Option<&HostBlock>,
    draft: &HostDraft,
) -> Result<String, EditError> {
    let local = Source {
        path: Default::default(),
        id: None,
        text,
    };
    // Check collisions against the final decoded patterns, not this synthetic header.
    patch::apply(&HostReport::default(), &local, target, draft).map(|change| change.text)
}

fn resolve<'a>(
    report: &HostReport,
    source: &'a Source,
    target: Option<&HostBlock>,
    session: &BlockSession,
) -> Result<(Selection<'a>, BlockView), EditError> {
    let selected = selection(&source.text, target);
    let mut text = match (session.text.as_deref(), target) {
        (Some(raw), _) => Cow::Borrowed(raw),
        (None, Some(_)) => Cow::Borrowed(selected.before),
        (None, None) => return Err(EditError::InvalidBlock),
    };
    let mut parsed = parse(&text, session.draft.is_some())?;
    if let Some(draft) = &session.draft
        && draft != &parsed.draft
    {
        let local = HostBlock {
            kind: Kind::Host,
            aliases: parsed.aliases,
            settings: parsed.settings,
            directives: Vec::new(),
            file: String::new(),
            line: 1,
            conditions: Vec::new(),
            read_only: None,
        };
        text = Cow::Owned(overlay(text.into_owned(), Some(&local), draft)?);
        parsed = parse(&text, false)?;
    }
    check_aliases(report, target, &parsed.aliases)?;
    if session.text.is_some() {
        validate_options(selected.before, &text)?;
    }
    let text = if text == selected.before {
        text.into_owned()
    } else {
        restore_endings(&text, selected.before, &source.text)
    };
    let other_bytes: usize = report
        .sources
        .iter()
        .filter(|other| other.path != source.path)
        .map(|other| other.text.len())
        .sum();
    if other_bytes + source.text.len() - selected.before.len()
        + selected.separator.len()
        + text.len()
        > BYTE_LIMIT
    {
        return Err(EditError::Limit);
    }
    Ok((
        selected,
        BlockView {
            text,
            draft: parsed.draft,
        },
    ))
}

/// Return only the selected declaration, with any pending form edits applied.
pub fn view(
    report: &HostReport,
    source: &Source,
    target: Option<&HostBlock>,
    session: &BlockSession,
) -> Result<BlockView, EditError> {
    if target.is_none() && session.text.is_none() {
        let draft = session.draft.as_ref().ok_or(EditError::InvalidBlock)?;
        let text = restore_endings(&patch::initial(draft)?, "", &source.text);
        return Ok(BlockView {
            text,
            draft: draft.clone(),
        });
    }
    resolve(report, source, target, session).map(|(_, view)| view)
}

pub(super) fn header(change: &patch::Change) -> Result<Vec<String>, EditError> {
    let line = change
        .text
        .lines()
        .nth(change.line - 1)
        .ok_or(EditError::InvalidBlock)?;
    match directive(line.trim())? {
        Directive::Block(Kind::Host, aliases) => Ok(aliases),
        _ => Err(EditError::InvalidBlock),
    }
}

/// Compare two whole files. Line endings are drawn only when the diff would otherwise hide them.
pub(super) fn compare(before: &str, after: &str) -> Result<Vec<DiffLine>, EditError> {
    if before == after {
        return Err(EditError::NoChanges);
    }
    let crlf = |text: &str| text.contains("\r\n");
    let bare = |text: &str| {
        text.split_inclusive('\n')
            .any(|line| line.ends_with('\n') && !line.ends_with("\r\n"))
    };
    if !(crlf(before) && bare(after) || bare(before) && crlf(after)) {
        match diff(before, after, 1) {
            Err(EditError::NoChanges) => (),
            result => return result,
        }
    }
    let draw = |text: &str| text.replace('\r', "␍").replace('\n', "␊\n");
    diff(&draw(before), &draw(after), 1)
}

fn diff(before: &str, after: &str, line: usize) -> Result<Vec<DiffLine>, EditError> {
    let old = before.lines().count();
    let new = after.lines().count();
    let prefix = before
        .lines()
        .zip(after.lines())
        .take_while(|(a, b)| a == b)
        .count();
    let suffix = before
        .lines()
        .rev()
        .zip(after.lines().rev())
        .take(old.min(new) - prefix)
        .take_while(|(a, b)| a == b)
        .count();
    let removed = old - prefix - suffix;
    let added = new - prefix - suffix;
    if removed + added == 0 {
        return Err(EditError::NoChanges);
    }
    if removed + added > MAX_DIFF_LINES {
        return Err(EditError::Limit);
    }
    let old = before.lines().skip(prefix).take(removed);
    let new = after.lines().skip(prefix).take(added);
    let mut changes = Vec::new();
    let entry = |kind, index: usize, raw: &str| DiffLine {
        kind,
        line: line + prefix + index,
        text: raw.into(),
    };
    let mut positions: HashMap<&str, Vec<usize>> = HashMap::new();
    for (index, raw) in new.clone().enumerate() {
        positions.entry(raw).or_default().push(index);
    }
    let find = |raw: &str, from: usize| {
        let indices = positions.get(raw)?;
        indices
            .get(indices.partition_point(|&index| index < from))
            .copied()
    };

    // Match commands and comments first so repeated options can't displace them in the preview.
    let mut from = 0;
    let mut anchors = old
        .clone()
        .enumerate()
        .filter_map(|(i, raw)| {
            let (name, _) = keyword(raw.trim_start());
            if !name.starts_with('#')
                && ![
                    "ProxyCommand",
                    "LocalCommand",
                    "RemoteCommand",
                    "KnownHostsCommand",
                ]
                .iter()
                .any(|option| name.eq_ignore_ascii_case(option))
            {
                return None;
            }
            let index = find(raw, from)?;
            from = index + 1;
            Some((i, index))
        })
        .peekable();
    let mut next = 0;
    let mut additions = new.enumerate();
    let add = |(index, raw): (usize, &str)| entry(DiffKind::Add, index, raw);
    for (i, raw) in old.enumerate() {
        let matched = if anchors.peek().is_some_and(|&(row, _)| row == i) {
            anchors.next().map(|(_, index)| index)
        } else {
            find(raw, next)
                .filter(|&index| anchors.peek().is_none_or(|&(_, anchor)| index < anchor))
        };
        let Some(index) = matched else {
            changes.push(entry(DiffKind::Remove, i, raw));
            continue;
        };
        changes.extend(additions.by_ref().take(index - next).map(add));
        additions.next();
        next = index + 1;
    }
    changes.extend(additions.map(add));
    Ok(changes)
}

/// Remove the targets, which must be in the order of the file.
pub(super) fn remove(source: &Source, targets: &[&HostBlock]) -> Result<patch::Change, EditError> {
    let mut text = String::with_capacity(source.text.len());
    let mut changes = Vec::new();
    let mut end = 0;
    for target in targets {
        let selected = selection(&source.text, Some(target));
        if contains_key(selected.before) {
            return Err(EditError::InvalidBlock);
        }
        changes.extend(diff(selected.before, "", selected.line)?);
        text.push_str(&source.text[end..selected.start]);
        end = selected.start + selected.before.len();
    }
    text.push_str(&source.text[end..]);
    Ok(patch::Change {
        text,
        line: changes.first().map_or(1, |entry| entry.line),
        diff: changes,
    })
}

/// Replace a single declaration or append a new one, retaining unrelated source bytes.
pub fn apply(
    report: &HostReport,
    source: &Source,
    target: Option<&HostBlock>,
    session: &BlockSession,
) -> Result<patch::Change, EditError> {
    let (selected, view) = resolve(report, source, target, session)?;
    if session.text.is_some() && contains_key(selected.before) {
        return Err(EditError::InvalidBlock);
    }
    let diff = diff(selected.before, &view.text, selected.line)?;
    let mut text = String::with_capacity(
        source.text.len() - selected.before.len() + selected.separator.len() + view.text.len(),
    );
    text.push_str(&source.text[..selected.start]);
    text.push_str(selected.separator);
    text.push_str(&view.text);
    text.push_str(&source.text[selected.start + selected.before.len()..]);
    Ok(patch::Change {
        text,
        diff,
        line: selected.line,
    })
}
