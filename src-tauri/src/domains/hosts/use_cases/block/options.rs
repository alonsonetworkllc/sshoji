use std::collections::HashMap;

use super::{EditError, keyword, syntax};

// Keep existing vendor options intact. Validate edits locally, never with ssh -G (Match exec).
pub(super) fn validate_options(before: &str, after: &str) -> Result<(), EditError> {
    let mut unchanged = HashMap::new();
    for line in before
        .lines()
        .map(str::trim)
        .filter(|s| !s.is_empty() && !s.starts_with('#'))
    {
        *unchanged.entry(line).or_insert(0usize) += 1;
    }
    for line in after.lines().skip(1).map(str::trim) {
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        if let Some(count) = unchanged.get_mut(line)
            && *count > 0
        {
            *count -= 1;
            continue;
        }
        let (name, rest) = keyword(line);
        let rest = rest.trim_start();
        let rest = rest.strip_prefix('=').unwrap_or(rest).trim_start();
        let values = syntax::arguments(rest).map_err(|_| EditError::InvalidBlock)?;
        let [value] = values.as_slice() else {
            if scalar(&name.to_ascii_lowercase(), "").is_some() {
                return Err(EditError::InvalidBlock);
            }
            continue;
        };
        if scalar(&name.to_ascii_lowercase(), &value.to_ascii_lowercase()) == Some(false) {
            return Err(EditError::InvalidBlock);
        }
    }
    Ok(())
}

// The inventory must not expose arbitrary arguments, including agent sockets and commands.
pub(in crate::domains::hosts::use_cases) fn summary(
    name: &str,
    mut values: Vec<String>,
) -> Option<String> {
    if values.len() != 1 {
        return None;
    }
    let value = values.pop()?;
    let normalized = value.to_ascii_lowercase();
    if name == "forwardagent" && !matches!(normalized.as_str(), "yes" | "no" | "true" | "false") {
        return None;
    }
    // Turning a proxy off is not a command, and tells it apart from a hidden one.
    if matches!(name, "proxyjump" | "proxycommand") {
        return (normalized == "none").then_some(value);
    }
    (scalar(name, &normalized) == Some(true)).then_some(value)
}

fn scalar(name: &str, value: &str) -> Option<bool> {
    let flag = matches!(value, "yes" | "no" | "true" | "false");
    Some(match name {
        "batchmode"
        | "canonicalizefallbacklocal"
        | "checkhostip"
        | "clearallforwardings"
        | "compression"
        | "enableescapecommandline"
        | "enablesshkeysign"
        | "exitonforwardfailure"
        | "forkafterauthentication"
        | "forwardx11"
        | "forwardx11trusted"
        | "gatewayports"
        | "gssapiauthentication"
        | "gssapidelegatecredentials"
        | "hashknownhosts"
        | "hostbasedauthentication"
        | "identitiesonly"
        | "kbdinteractiveauthentication"
        | "nohostauthenticationforlocalhost"
        | "passwordauthentication"
        | "permitlocalcommand"
        | "proxyusefdpass"
        | "stdinnull"
        | "streamlocalbindunlink"
        | "tcpkeepalive"
        | "usekeychain"
        | "visualhostkey" => flag,
        "forwardagent" => {
            flag || value.contains('/') || (value.starts_with('$') && value.len() > 1)
        }
        "serveraliveinterval" | "forwardx11timeout" => duration(value),
        "connecttimeout" => value == "none" || duration(value),
        "controlpersist" => flag || duration(value),
        "serveralivecountmax" | "numberofpasswordprompts" | "canonicalizemaxdots" => {
            matches!(value.parse::<i32>(), Ok(0..))
        }
        "connectionattempts" | "requiredrsasize" => matches!(value.parse::<i32>(), Ok(1..)),
        "stricthostkeychecking" => flag || matches!(value, "accept-new" | "ask" | "off"),
        "controlmaster" => flag || matches!(value, "ask" | "auto" | "autoask"),
        "addressfamily" => matches!(value, "any" | "inet" | "inet6"),
        "requesttty" => flag || matches!(value, "force" | "auto"),
        "sessiontype" => matches!(value, "none" | "subsystem" | "default"),
        "updatehostkeys" | "verifyhostkeydns" => flag || value == "ask",
        "fingerprinthash" => matches!(value, "md5" | "sha256"),
        "loglevel" => matches!(
            value,
            "quiet"
                | "fatal"
                | "error"
                | "info"
                | "verbose"
                | "debug"
                | "debug1"
                | "debug2"
                | "debug3"
        ),
        _ => return None,
    })
}

fn duration(mut value: &str) -> bool {
    if value.is_empty() {
        return false;
    }
    let mut seconds = 0i32;
    while !value.is_empty() {
        let end = value
            .find(|c: char| !c.is_ascii_digit())
            .unwrap_or(value.len());
        let Ok(n) = value[..end].parse::<i32>() else {
            return false;
        };
        value = &value[end..];
        let factor = match value.as_bytes().first() {
            None | Some(b's') => 1,
            Some(b'm') => 60,
            Some(b'h') => 3600,
            Some(b'd') => 86400,
            Some(b'w') => 604800,
            _ => return false,
        };
        let Some(total) = n.checked_mul(factor).and_then(|v| seconds.checked_add(v)) else {
            return false;
        };
        seconds = total;
        value = value.get(1..).unwrap_or_default();
    }
    true
}
