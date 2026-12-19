use crate::domains::hosts::types::{Code, Kind, Name};

pub(super) enum Directive {
    Block(Kind, Vec<String>),
    Include(Vec<String>),
    Setting(Name, String),
    Other,
}

pub(super) fn parse(keyword: &str, rest: &str) -> Result<Directive, Code> {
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
            arguments(rest)?;
            return Ok(Directive::Other);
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

fn arguments(rest: &str) -> Result<Vec<String>, Code> {
    let mut args = Vec::new();
    let mut word = String::new();
    let mut chars = rest.chars().peekable();
    let mut quote = None;
    let mut started = false;
    while let Some(c) = chars.next() {
        match c {
            '#' if !started => break,
            ' ' | '\t' if quote.is_none() => {
                if started {
                    args.push(std::mem::take(&mut word));
                    started = false;
                }
                continue;
            }
            '\\' if matches!(chars.peek(), Some('\\' | '"' | '\''))
                || (quote.is_none() && chars.peek() == Some(&' ')) =>
            {
                word.push(chars.next().unwrap());
            }
            '\'' | '"' if quote.is_none() => quote = Some(c),
            _ if quote == Some(c) => quote = None,
            _ => word.push(c),
        }
        started = true;
    }
    if started {
        args.push(word);
    }
    if quote.is_some() || args.is_empty() {
        return Err(Code::Malformed);
    }
    Ok(args)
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
