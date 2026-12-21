export const help = {
    AddKeysToAgent:
        'Add loaded keys to the SSH agent automatically. Use confirm or a time limit to restrict their use.',
    AddressFamily: 'Choose which IP address family to use: any, inet for IPv4, or inet6 for IPv6.',
    BatchMode: 'Disable interactive prompts, including passwords and host key confirmation, for unattended jobs.',
    BindAddress: 'Select the local source IP address for the connection.',
    BindInterface: 'Select a local network interface whose address will be used for the connection.',
    CanonicalDomains: 'List domain suffixes to search when hostname canonicalization is enabled.',
    CanonicalizeFallbackLocal:
        'Allow the system resolver to try its search rules if hostname canonicalization fails; no makes the connection fail instead.',
    CanonicalizeHostname:
        'Resolve the destination to a canonical name and reprocess matching configuration. Use always to include proxied connections.',
    CanonicalizeMaxDots: 'Set the maximum number of dots in a hostname eligible for canonicalization.',
    CanonicalizePermittedCNAMEs:
        'Limit which DNS aliases may be followed during canonicalization using source:target domain patterns.',
    CASignatureAlgorithms: 'Choose the allowed algorithms for certificate authority signatures on host certificates.',
    CertificateFile:
        'Specify a user certificate file for authentication. Its matching private key must be available separately; multiple entries are allowed.',
    ChannelTimeout:
        'Close inactive channel types after a time limit, for example session=5m. Closing a channel may not stop its processes.',
    CheckHostIP: 'Also check and record the server IP address in known hosts to help detect DNS spoofing.',
    Ciphers:
        'Choose the allowed encryption ciphers and their preference order. Changing the defaults can weaken protection or break compatibility.',
    ClearAllForwardings: 'Clear local, remote and dynamic forwarding rules for this connection.',
    Compression:
        'Compress connection traffic. Mixing trusted and untrusted traffic on a compressed connection can leak information.',
    ConnectionAttempts: 'Set the number of connection attempts before giving up, with one attempt per second.',
    ConnectTimeout: 'Set the connection and initial SSH handshake timeout in seconds.',
    ControlMaster:
        'Share one SSH connection among multiple sessions using a control socket. The ask modes require confirmation.',
    ControlPath: 'Set the socket path for shared connections. Place it in a directory other users cannot write to.',
    ControlPersist:
        'Keep a shared master connection open after its initial client exits, indefinitely or for an idle duration such as 10m.',
    DynamicForward:
        'Create a local SOCKS proxy through the SSH connection, for example localhost:1080. A non-loopback bind can expose it to others.',
    EnableEscapeCommandline: 'Enable the interactive escape menu command line, normally entered with ~C.',
    EnableSSHKeysign:
        'Allow the ssh-keysign helper for host-based authentication. This is effective only in the global client configuration.',
    EscapeChar: 'Set the escape character for interactive sessions, or use none to disable escapes.',
    ExitOnForwardFailure:
        'Exit if a requested forwarding listener cannot be established. It does not check whether the final destination is reachable.',
    FingerprintHash: 'Choose the hash used to display key fingerprints, such as sha256 or md5.',
    ForkAfterAuthentication:
        'Put SSH in the background after authentication and before running the command; standard input is redirected from null.',
    ForwardAgent:
        'Forward access to your SSH agent to the remote host. A remote attacker with socket access could authenticate using your agent.',
    ForwardX11:
        'Forward X11 applications to your local display. A compromised remote host may gain access to that display.',
    ForwardX11Timeout:
        'Set how many seconds to accept new untrusted X11 connections. Enter 1200 for 20 minutes or 0 for no time limit.',
    ForwardX11Trusted:
        'Give remote X11 clients full access to your local display, including potentially sensitive input.',
    GatewayPorts:
        'Allow other hosts to reach locally forwarded ports by binding them beyond loopback. This can expose services to the network.',
    GlobalKnownHostsFile: 'Choose the system-wide known-hosts files used to verify server identities.',
    GSSAPIAuthentication: 'Allow GSSAPI user authentication, such as Kerberos authentication.',
    GSSAPIDelegateCredentials:
        'Delegate GSSAPI credentials to the server. Enable only for a server trusted to use them.',
    HashKnownHosts:
        'Hash hostnames and addresses when adding them to known hosts. Existing entries are not converted automatically.',
    HostbasedAcceptedAlgorithms: 'Choose signature algorithms allowed for host-based user authentication.',
    HostbasedAuthentication: 'Allow authentication using the client host identity and local user identity.',
    HostKeyAlgorithms:
        'Choose the server host key algorithms accepted and their preference order. Changing defaults can weaken server verification.',
    HostKeyAlias:
        'Use a different name when looking up or saving the server host key and validating host certificates.',
    HostName: 'Set the actual destination hostname or IP address for this alias.',
    IdentitiesOnly:
        'Offer only configured identity and certificate files, rather than every identity offered by the agent or providers.',
    IdentityAgent: 'Choose the SSH agent socket, or none to disable agent use for this connection.',
    IdentityFile:
        'Specify a private key identity to try for authentication. Multiple entries add identities rather than replacing earlier ones.',
    IgnoreUnknown:
        'List unrecognized option names or patterns to ignore. Put it before options that older clients may not support.',
    IPQoS: 'Set IP quality-of-service markings for interactive and non-interactive traffic.',
    KbdInteractiveAuthentication:
        'Allow keyboard-interactive authentication, which may prompt for passwords or verification codes.',
    KbdInteractiveDevices:
        'List keyboard-interactive authentication methods to request; the server determines which are available.',
    KexAlgorithms:
        'Choose allowed key exchange algorithms and their preference order. Changing defaults can weaken protection or break compatibility.',
    KnownHostsCommand:
        'Run a local command to supply additional known-host entries. The configured command executes on your computer.',
    LocalCommand:
        'Run a local shell command after connecting when PermitLocalCommand is enabled. The command executes on your computer.',
    LocalForward:
        'Forward a local TCP port or socket to a destination reached from the server. A non-loopback listener can expose the destination.',
    LogLevel:
        'Set SSH diagnostic verbosity, for example ERROR, INFO or DEBUG. Debug logs can reveal sensitive details.',
    LogVerbose: 'Enable detailed debug logging for matching source locations. Logs can reveal sensitive details.',
    MACs: 'Choose message authentication algorithms and their preference order. Changing defaults can weaken integrity protection or break compatibility.',
    NoHostAuthenticationForLocalhost:
        'Skip host key authentication for localhost. This removes server identity verification for those connections.',
    NoHostAuthenticationForProxyCommand:
        'Skip host key authentication for ProxyCommand connections. This removes server identity verification and is unsafe on untrusted paths.',
    NumberOfPasswordPrompts: 'Set how many password prompts are allowed before SSH gives up.',
    ObscureKeystrokeTiming:
        'Reduce timing information leaked by interactive keystrokes by sending traffic at regular intervals.',
    PasswordAuthentication: 'Allow password authentication when the server offers it.',
    PermitLocalCommand:
        'Allow LocalCommand to execute on your computer after connecting. Enable only for trusted configuration.',
    PermitRemoteOpen: 'Restrict destinations accessible through remote SOCKS forwarding, for example host.example:443.',
    PKCS11Provider:
        'Select a local PKCS#11 library providing keys for authentication. Loading a library executes its code.',
    Port: 'Set the destination SSH port, for example 22.',
    PreferredAuthentications: 'Set the order in which SSH tries user authentication methods.',
    ProxyCommand: 'Run a local command to connect to the server. This executes shell code on your computer.',
    ProxyJump: 'Connect through one or more SSH jump hosts before reaching the destination.',
    ProxyUseFdpass:
        'Expect ProxyCommand to pass an open connection file descriptor back to SSH instead of forwarding data itself.',
    PubkeyAcceptedAlgorithms: 'Choose signature algorithms allowed for public-key user authentication.',
    PubkeyAuthentication: 'Allow authentication using a public key or certificate.',
    RefuseConnection: 'Stop before connecting and display the message you enter here.',
    RekeyLimit: 'Set the data volume and optional time before SSH renegotiates connection keys, for example 1G 1h.',
    RemoteCommand:
        'Run the specified command on the remote host after connecting. It executes with the remote account’s permissions.',
    RemoteForward:
        'Forward a remote TCP port or socket to a local destination, or create a remote SOCKS proxy. Remote listeners can expose services.',
    RequestTTY: 'Control whether SSH requests a remote terminal: yes, no, force or auto.',
    RequiredRSASize: 'Set the minimum accepted RSA key size in bits. Raising it can reject older keys.',
    RevokedHostKeys: 'Specify a file of revoked host keys or a key revocation list. Matching server keys are rejected.',
    SecurityKeyProvider:
        'Choose the local library used to communicate with security keys. Loading a library executes its code.',
    SendEnv:
        'Select local environment variables to send to the server. The server must accept them; avoid sending secrets.',
    ServerAliveCountMax: 'Set how many unanswered encrypted server-alive messages are tolerated before disconnecting.',
    ServerAliveInterval:
        'Set the interval in seconds of inactivity before sending an encrypted server-alive message; zero disables it.',
    SessionType:
        'Use default for a shell or command, subsystem for a service, or none for forwarding without a remote session.',
    SetEnv: 'Set environment variables to send to the server. The server must accept them; avoid sending secrets.',
    StdinNull: 'Read standard input from the null device instead of the terminal or calling process.',
    StreamLocalBindMask: 'Set the octal permission mask for a local Unix-domain forwarding socket, for example 0177.',
    StreamLocalBindUnlink:
        'Remove an existing Unix-domain socket file before creating a forwarding listener at the same path.',
    StrictHostKeyChecking:
        'Control trust in server keys. yes rejects unknown or changed keys; accept-new accepts new keys but rejects changed ones.',
    SyslogFacility: 'Choose the syslog facility used for SSH messages.',
    Tag: 'Assign a configuration tag that can be matched by a later Match tagged condition.',
    TCPKeepAlive:
        'Use TCP keepalive probes to detect a dead connection. These probes are not protected by SSH encryption.',
    Tunnel: 'Request tunnel device forwarding for IP traffic. This can route network traffic through the remote host.',
    TunnelDevice: 'Choose the local and optionally remote tunnel device numbers, for example 0:1.',
    UpdateHostKeys:
        'Learn additional server host keys after authentication to support key rotation. Trust depends on the verified existing host key.',
    UseKeychain:
        'On macOS, use Keychain to store and retrieve private-key passphrases when supported by Apple’s SSH client.',
    User: 'Set the account name used to log in to the remote host.',
    UserKnownHostsFile: 'Choose the user known-hosts files used to verify server identities.',
    VerifyHostKeyDNS:
        'Check server host keys against SSHFP DNS records. Only securely validated DNS records can be trusted automatically.',
    VersionAddendum: 'Add text to the SSH client version banner, or use none for no addition.',
    VisualHostKey: 'Display a visual representation of the server host key fingerprint for comparison.',
    WarnWeakCrypto: 'Warn when a connection uses key exchange vulnerable to future quantum decryption.',
    XAuthLocation: 'Set the path to the xauth program used for X11 forwarding.',
    Host: 'Apply following settings to matching host patterns until the next Host or Match. A wildcard or shared line can affect multiple hosts.',
    Include:
        'Read additional configuration files at this point, optionally using path patterns. Included settings can affect multiple hosts.',
    Match: 'Apply following settings only when the specified conditions match. Match exec runs a local shell command when SSH evaluates it.',
    Unknown:
        'An unrecognized or vendor-specific setting. Check the relevant SSH client documentation before changing it.',
};
