use crate::domains::hosts::types::{Code, Kind, Name};

pub(in crate::domains::hosts::use_cases) enum Directive {
    Block(Kind, Vec<String>),
    Include(Vec<String>),
    Setting(Name, String),
    Other(Vec<String>),
}

pub(in crate::domains::hosts::use_cases) fn parse(
    keyword: &str,
    rest: &str,
) -> Result<Directive, Code> {
    if keyword.len() + rest.len() > 8192 {
        return Err(Code::Limit);
    }
    if rest.chars().any(|c| c.is_control() && c != '\t') {
        return Err(Code::Malformed);
    }
    let rest = rest.trim_start();
    let rest = rest.strip_prefix('=').unwrap_or(rest).trim_start();
    if keyword.is_empty()
        || !keyword.bytes().all(|b| b.is_ascii_alphanumeric())
        || rest.is_empty()
        || rest.starts_with('#')
    {
        return Err(Code::Malformed);
    }
    let name = match keyword {
        "match" => return Ok(Directive::Block(Kind::Match, criteria(arguments(rest)?)?)),
        "host" | "include" => {
            let values = arguments(rest)?;
            if values.iter().any(String::is_empty) {
                return Err(Code::Malformed);
            }
            return Ok(if keyword == "host" {
                Directive::Block(Kind::Host, values)
            } else {
                Directive::Include(values)
            });
        }
        "hostname" => Name::HostName,
        "user" => Name::User,
        "port" => Name::Port,
        "identityfile" => Name::IdentityFile,
        _ => {
            return Ok(Directive::Other(arguments(rest)?));
        }
    };
    let mut values = arguments(rest)?;
    if values.len() != 1 || values[0].is_empty() {
        return Err(Code::Malformed);
    }
    let value = values.remove(0);
    if matches!(name, Name::Port) {
        let service = value.bytes().any(|b| b.is_ascii_alphabetic())
            && value
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'-');
        if !service && !matches!(value.parse::<u16>(), Ok(1..)) {
            return Err(Code::Malformed);
        }
    }
    Ok(Directive::Setting(name, value))
}

pub(in crate::domains::hosts::use_cases) fn arguments(mut rest: &str) -> Result<Vec<String>, Code> {
    let mut args = Vec::new();
    while !rest.is_empty() && !rest.starts_with('#') {
        let mut word = String::new();
        let len = argument_len(rest, |c| word.push(c))?;
        args.push(word);
        rest = rest[len..].trim_start_matches([' ', '\t']);
    }
    if args.is_empty() {
        return Err(Code::Malformed);
    }
    Ok(args)
}

/// Return the source width of one argument while emitting its decoded characters.
pub(in crate::domains::hosts::use_cases) fn argument_len(
    rest: &str,
    mut emit: impl FnMut(char),
) -> Result<usize, Code> {
    let mut chars = rest.char_indices().peekable();
    let mut quote = None;
    while let Some((index, c)) = chars.next() {
        match c {
            ' ' | '\t' if quote.is_none() => return Ok(index),
            '\\' if matches!(chars.peek(), Some((_, '\\' | '"' | '\'')))
                || (quote.is_none() && matches!(chars.peek(), Some((_, ' ')))) =>
            {
                emit(chars.next().unwrap().1);
            }
            '\'' | '"' if quote.is_none() => quote = Some(c),
            _ if quote == Some(c) => quote = None,
            _ => emit(c),
        }
    }
    if quote.is_some() {
        return Err(Code::Malformed);
    }
    Ok(rest.len())
}

fn criteria(args: Vec<String>) -> Result<Vec<String>, Code> {
    let mut args = args.into_iter();
    let mut names: Vec<String> = Vec::new();
    while let Some(token) = args.next() {
        let (key, inline) = match token.split_once('=') {
            Some((key, value)) => (key, Some(value)),
            None => (token.as_str(), None),
        };
        let name = key.to_ascii_lowercase();
        let criterion = name.strip_prefix('!').unwrap_or(&name);
        match criterion {
            "all" | "canonical" | "final" if inline.is_some() => return Err(Code::Malformed),
            "all" => {
                if !args.as_slice().is_empty()
                    || !(names.is_empty() || names == ["canonical"] || names == ["final"])
                {
                    return Err(Code::Malformed);
                }
            }
            "canonical" | "final" => (),
            "exec" | "command" | "host" | "originalhost" | "localnetwork" | "tagged" | "user"
            | "localuser" | "version" | "sessiontype" => {
                let empty = match inline {
                    Some(value) => value.is_empty(),
                    None => args.next().ok_or(Code::Malformed)?.is_empty(),
                };
                if empty && !matches!(criterion, "tagged" | "command") {
                    return Err(Code::Malformed);
                }
            }
            _ => return Err(Code::Malformed),
        }
        names.push(name);
    }
    Ok(names)
}
