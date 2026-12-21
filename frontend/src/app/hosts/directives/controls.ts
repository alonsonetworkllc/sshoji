const flags = new Set([
    'batchmode',
    'canonicalizefallbacklocal',
    'checkhostip',
    'clearallforwardings',
    'compression',
    'enableescapecommandline',
    'enablesshkeysign',
    'exitonforwardfailure',
    'forkafterauthentication',
    'forwardx11',
    'forwardx11trusted',
    'gatewayports',
    'gssapiauthentication',
    'gssapidelegatecredentials',
    'hashknownhosts',
    'hostbasedauthentication',
    'identitiesonly',
    'kbdinteractiveauthentication',
    'nohostauthenticationforlocalhost',
    'passwordauthentication',
    'permitlocalcommand',
    'proxyusefdpass',
    'stdinnull',
    'streamlocalbindunlink',
    'tcpkeepalive',
    'usekeychain',
    'visualhostkey',
]);

const counts = new Set([
    'canonicalizemaxdots',
    'connectionattempts',
    'numberofpasswordprompts',
    'port',
    'requiredrsasize',
    'serveralivecountmax',
]);

const durations = new Set(['serveraliveinterval', 'connecttimeout', 'forwardx11timeout']);

// Mixed SSH options can also accept paths, durations with units, or enumerated values.
export function controlFor(key: string, value: string, pending = false) {
    if ((counts.has(key) || (!pending && durations.has(key))) && /^\d*$/.test(value)) return 'number';

    if ((flags.has(key) || key === 'forwardagent') && /^(yes|no|true|false)$/i.test(value)) return 'switch';

    return 'text';
}

export function initialValue(name: string) {
    const key = name.toLowerCase();

    return flags.has(key) || key === 'forwardagent' ? 'no' : '';
}
