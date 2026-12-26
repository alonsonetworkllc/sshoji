use super::Outcome;
use crate::domains::hosts::types::DeclaredOption;

/// Refused options sshoji may name. An unlisted one could hold anything, so its name stays hidden.
const REFUSED: &[&str] = &[
    "AddressFamily",
    "BindAddress",
    "BindInterface",
    "CanonicalizeHostname",
    "CASignatureAlgorithms",
    "CertificateFile",
    "CheckHostIP",
    "Ciphers",
    "GlobalKnownHostsFile",
    "HashKnownHosts",
    "HostbasedAcceptedAlgorithms",
    "HostKeyAlgorithms",
    "HostKeyAlias",
    "KexAlgorithms",
    "KnownHostsCommand",
    "LocalCommand",
    "MACs",
    "NoHostAuthenticationForLocalhost",
    "NoHostAuthenticationForProxyCommand",
    "PermitLocalCommand",
    "PKCS11Provider",
    "PreferredAuthentications",
    "ProxyCommand",
    "ProxyJump",
    "PubkeyAcceptedAlgorithms",
    "PubkeyAcceptedKeyTypes",
    "PubkeyAuthentication",
    "RefuseConnection",
    "RekeyLimit",
    "RemoteCommand",
    "RequiredRSASize",
    "RevokedHostKeys",
    "SecurityKeyProvider",
    "StrictHostKeyChecking",
    "UserKnownHostsFile",
    "VerifyHostKeyDNS",
];

/// The refusal for an option, by its known name and never by the text in the file.
pub(super) fn refuse(option: &DeclaredOption) -> Outcome {
    REFUSED
        .iter()
        .find(|name| option.name.eq_ignore_ascii_case(name))
        .map_or(Outcome::UnsupportedOption, |name| {
            Outcome::UnsupportedDirective(name)
        })
}

/// Whether a connection made by sshoji does what this option asks, or cannot be affected by it.
/// docs/design/ssh-workspace.md records the reason for each option.
pub(super) fn supported(option: &DeclaredOption) -> bool {
    let value = match option.arguments.as_slice() {
        [value] => value.to_ascii_lowercase(),
        _ => String::new(),
    };
    let value = value.as_str();
    match option.name.to_ascii_lowercase().as_str() {
        // sshoji offers the one configured key itself. It has no agent or keychain to change that.
        "addkeystoagent" | "identitiesonly" | "identityagent" | "usekeychain"
        // It asks for a passphrase in a window, and never signs in any other way than with the key.
        | "batchmode" | "challengeresponseauthentication" | "enablesshkeysign"
        | "gssapiauthentication" | "gssapidelegatecredentials" | "hostbasedauthentication"
        | "kbdinteractiveauthentication" | "kbdinteractivedevices" | "numberofpasswordprompts"
        | "passwordauthentication"
        // It opens no terminal, forwards nothing and sends no variables.
        | "clearallforwardings" | "dynamicforward" | "enableescapecommandline" | "escapechar"
        | "exitonforwardfailure" | "forkafterauthentication" | "forwardagent" | "forwardx11"
        | "forwardx11timeout" | "forwardx11trusted" | "gatewayports" | "localforward"
        | "permitremoteopen" | "remoteforward" | "requesttty" | "sendenv" | "sessiontype"
        | "setenv" | "stdinnull" | "streamlocalbindmask" | "streamlocalbindunlink" | "tunnel"
        | "tunneldevice" | "xauthlocation"
        // It always makes its own connection, with its own limits.
        | "channeltimeout" | "compression" | "connectionattempts" | "connecttimeout"
        | "controlmaster" | "controlpath" | "controlpersist" | "ipqos"
        | "obscurekeystroketiming" | "proxyusefdpass" | "serveralivecountmax"
        | "serveraliveinterval" | "tcpkeepalive" | "versionaddendum"
        // Messages, and options that only matter together with one that is refused.
        | "canonicaldomains" | "canonicalizefallbacklocal" | "canonicalizemaxdots"
        | "canonicalizepermittedcnames" | "fingerprinthash" | "ignoreunknown" | "loglevel"
        | "logverbose" | "syslogfacility" | "tag" | "visualhostkey" | "warnweakcrypto"
        // sshoji never learns keys from a server, so known_hosts only gets what the user reviewed.
        | "updatehostkeys" => true,
        "canonicalizehostname"
        | "checkhostip"
        | "nohostauthenticationforlocalhost"
        | "nohostauthenticationforproxycommand"
        | "permitlocalcommand"
        | "verifyhostkeydns" => matches!(value, "no" | "false"),
        "hashknownhosts" => matches!(value, "yes" | "true" | "no" | "false"),
        "knownhostscommand" | "pkcs11provider" | "remotecommand" | "revokedhostkeys" => {
            value == "none"
        }
        "pubkeyauthentication" => matches!(value, "yes" | "true"),
        // Both mean that nobody trusts a new or changed key but the user.
        "stricthostkeychecking" => matches!(value, "yes" | "true" | "ask"),
        "addressfamily" => matches!(value, "any" | "inet" | "inet6"),
        "preferredauthentications" => value.split(',').any(|method| method == "publickey"),
        _ => false,
    }
}
