import type { help as englishHelp } from './help-en';

export const help = {
    AddKeysToAgent:
        'Fügt geladene Schlüssel automatisch zum SSH-Agenten hinzu. Mit confirm oder einem Zeitlimit schränken Sie ihre Verwendung ein.',
    AddressFamily: 'Legt die IP-Adressfamilie fest: any, inet für IPv4 oder inet6 für IPv6.',
    BatchMode:
        'Deaktiviert interaktive Abfragen, auch für Passwörter und die Bestätigung von Host-Schlüsseln, für unbeaufsichtigte Aufgaben.',
    BindAddress: 'Legt die lokale IP-Quelladresse für die Verbindung fest.',
    BindInterface: 'Legt die lokale Netzwerkschnittstelle fest, deren Adresse für die Verbindung verwendet wird.',
    CanonicalDomains:
        'Listet die Domain-Suffixe auf, die durchsucht werden, wenn die Kanonisierung von Hostnamen aktiviert ist.',
    CanonicalizeFallbackLocal:
        'Erlaubt dem System-Resolver, seine Suchregeln anzuwenden, wenn die Kanonisierung des Hostnamens fehlschlägt. Bei no schlägt stattdessen die Verbindung fehl.',
    CanonicalizeHostname:
        'Löst das Ziel in einen kanonischen Namen auf und wertet die passende Konfiguration erneut aus. Mit always gilt dies auch für Verbindungen über einen Proxy.',
    CanonicalizeMaxDots: 'Legt fest, wie viele Punkte ein Hostname höchstens enthalten darf, um kanonisiert zu werden.',
    CanonicalizePermittedCNAMEs:
        'Schränkt über Domain-Muster der Form Quelle:Ziel ein, welchen DNS-Aliassen bei der Kanonisierung gefolgt werden darf.',
    CASignatureAlgorithms:
        'Legt die zulässigen Algorithmen für Signaturen von Zertifizierungsstellen auf Host-Zertifikaten fest.',
    CertificateFile:
        'Gibt eine Benutzerzertifikatsdatei für die Authentifizierung an. Der zugehörige private Schlüssel muss separat verfügbar sein. Mehrere Einträge sind erlaubt.',
    ChannelTimeout:
        'Schließt inaktive Kanaltypen nach einem Zeitlimit, zum Beispiel session=5m. Das Schließen eines Kanals beendet seine Prozesse möglicherweise nicht.',
    CheckHostIP:
        'Prüft und speichert zusätzlich die IP-Adresse des Servers in den bekannten Hosts, um DNS-Spoofing leichter zu erkennen.',
    Ciphers:
        'Legt die zulässigen Verschlüsselungsverfahren und ihre Reihenfolge fest. Änderungen an den Standardwerten können den Schutz schwächen oder die Kompatibilität beeinträchtigen.',
    ClearAllForwardings: 'Verwirft lokale, entfernte und dynamische Weiterleitungsregeln für diese Verbindung.',
    Compression:
        'Komprimiert den Datenverkehr der Verbindung. Werden vertrauenswürdige und nicht vertrauenswürdige Daten über eine komprimierte Verbindung gemischt, können Informationen preisgegeben werden.',
    ConnectionAttempts:
        'Legt die Anzahl der Verbindungsversuche fest, bevor SSH aufgibt. Pro Sekunde erfolgt ein Versuch.',
    ConnectTimeout: 'Legt das Zeitlimit für Verbindungsaufbau und ersten SSH-Handshake in Sekunden fest.',
    ControlMaster:
        'Nutzt eine SSH-Verbindung über einen Control-Socket für mehrere Sitzungen gemeinsam. Die ask-Modi verlangen eine Bestätigung.',
    ControlPath:
        'Legt den Socket-Pfad für gemeinsam genutzte Verbindungen fest. Verwenden Sie ein Verzeichnis, in das andere Benutzer nicht schreiben können.',
    ControlPersist:
        'Hält eine gemeinsame Master-Verbindung offen, nachdem ihr erster Client beendet wurde: unbegrenzt oder für eine Leerlaufzeit wie 10m.',
    DynamicForward:
        'Erstellt einen lokalen SOCKS-Proxy über die SSH-Verbindung, zum Beispiel localhost:1080. Eine Bindung außerhalb von Loopback kann ihn für andere zugänglich machen.',
    EnableEscapeCommandline:
        'Aktiviert die Befehlszeile des interaktiven Escape-Menüs, die normalerweise mit ~C geöffnet wird.',
    EnableSSHKeysign:
        'Erlaubt das Hilfsprogramm ssh-keysign für die hostbasierte Authentifizierung. Dies wirkt nur in der globalen Client-Konfiguration.',
    EscapeChar: 'Legt das Escape-Zeichen für interaktive Sitzungen fest. Mit none werden Escapes deaktiviert.',
    ExitOnForwardFailure:
        'Beendet SSH, wenn ein angeforderter Listener für eine Weiterleitung nicht eingerichtet werden kann. Ob das endgültige Ziel erreichbar ist, wird nicht geprüft.',
    FingerprintHash:
        'Legt das Hash-Verfahren für die Anzeige von Schlüssel-Fingerabdrücken fest, zum Beispiel sha256 oder md5.',
    ForkAfterAuthentication:
        'Verschiebt SSH nach der Authentifizierung und vor dem Ausführen des Befehls in den Hintergrund. Die Standardeingabe wird vom Null-Gerät umgeleitet.',
    ForwardAgent:
        'Leitet den Zugriff auf Ihren SSH-Agenten an den entfernten Host weiter. Ein Angreifer mit Zugriff auf den dortigen Socket könnte sich über Ihren Agenten authentifizieren.',
    ForwardX11:
        'Leitet X11-Programme an Ihre lokale Anzeige weiter. Ein kompromittierter entfernter Host kann Zugriff auf diese Anzeige erhalten.',
    ForwardX11Timeout:
        'Legt fest, wie viele Sekunden lang neue nicht vertrauenswürdige X11-Verbindungen angenommen werden. Geben Sie 1200 für 20 Minuten oder 0 für kein Zeitlimit ein.',
    ForwardX11Trusted:
        'Gewährt entfernten X11-Clients vollen Zugriff auf Ihre lokale Anzeige, einschließlich möglicherweise vertraulicher Eingaben.',
    GatewayPorts:
        'Erlaubt anderen Hosts den Zugriff auf lokal weitergeleitete Ports, indem diese auch außerhalb von Loopback gebunden werden. Dadurch können Dienste im Netzwerk zugänglich werden.',
    GlobalKnownHostsFile:
        'Legt die systemweiten Dateien mit bekannten Hosts fest, mit denen die Identität von Servern geprüft wird.',
    GSSAPIAuthentication: 'Erlaubt die Benutzerauthentifizierung über GSSAPI, zum Beispiel mit Kerberos.',
    GSSAPIDelegateCredentials:
        'Delegiert GSSAPI-Anmeldedaten an den Server. Aktivieren Sie dies nur für Server, denen Sie deren Verwendung anvertrauen.',
    HashKnownHosts:
        'Speichert Hostnamen und Adressen beim Hinzufügen zu den bekannten Hosts als Hash. Vorhandene Einträge werden nicht automatisch umgewandelt.',
    HostbasedAcceptedAlgorithms:
        'Legt die zulässigen Signaturalgorithmen für die hostbasierte Benutzerauthentifizierung fest.',
    HostbasedAuthentication:
        'Erlaubt die Authentifizierung über die Identität des Client-Hosts und des lokalen Benutzers.',
    HostKeyAlgorithms:
        'Legt die akzeptierten Algorithmen für Host-Schlüssel des Servers und ihre Reihenfolge fest. Änderungen an den Standardwerten können die Serverprüfung schwächen.',
    HostKeyAlias:
        'Verwendet einen anderen Namen beim Suchen oder Speichern des Host-Schlüssels des Servers und beim Prüfen von Host-Zertifikaten.',
    HostName: 'Legt den tatsächlichen Hostnamen oder die IP-Adresse des Ziels für diesen Alias fest.',
    IdentitiesOnly:
        'Bietet nur konfigurierte Identitäts- und Zertifikatsdateien an, statt aller Identitäten des Agenten oder der Provider.',
    IdentityAgent: 'Legt den Socket des SSH-Agenten fest. Mit none wird für diese Verbindung kein Agent verwendet.',
    IdentityFile:
        'Gibt einen privaten Schlüssel an, der bei der Authentifizierung versucht wird. Mehrere Einträge fügen Identitäten hinzu, statt frühere zu ersetzen.',
    IgnoreUnknown:
        'Listet unbekannte Optionsnamen oder Muster auf, die ignoriert werden. Setzen Sie dies vor Optionen, die ältere Clients möglicherweise nicht unterstützen.',
    IPQoS: 'Legt die IP-Quality-of-Service-Markierungen für interaktiven und nicht interaktiven Datenverkehr fest.',
    KbdInteractiveAuthentication:
        'Erlaubt die tastaturinteraktive Authentifizierung, bei der Passwörter oder Bestätigungscodes abgefragt werden können.',
    KbdInteractiveDevices:
        'Listet die gewünschten Methoden für die tastaturinteraktive Authentifizierung auf. Der Server bestimmt, welche verfügbar sind.',
    KexAlgorithms:
        'Legt die zulässigen Algorithmen für den Schlüsselaustausch und ihre Reihenfolge fest. Änderungen an den Standardwerten können den Schutz schwächen oder die Kompatibilität beeinträchtigen.',
    KnownHostsCommand:
        'Führt einen lokalen Befehl aus, der weitere Einträge für bekannte Hosts liefert. Der konfigurierte Befehl wird auf Ihrem Computer ausgeführt.',
    LocalCommand:
        'Führt nach dem Verbinden einen lokalen Shell-Befehl aus, wenn PermitLocalCommand aktiviert ist. Der Befehl wird auf Ihrem Computer ausgeführt.',
    LocalForward:
        'Leitet einen lokalen TCP-Port oder Socket an ein Ziel weiter, das vom Server aus erreicht wird. Ein Listener außerhalb von Loopback kann das Ziel für andere zugänglich machen.',
    LogLevel:
        'Legt fest, wie ausführlich SSH Diagnosemeldungen ausgibt, zum Beispiel ERROR, INFO oder DEBUG. Debug-Protokolle können vertrauliche Details enthalten.',
    LogVerbose:
        'Aktiviert ausführliche Debug-Protokolle für passende Stellen im Quellcode. Protokolle können vertrauliche Details enthalten.',
    MACs: 'Legt die Algorithmen zur Nachrichtenauthentifizierung und ihre Reihenfolge fest. Änderungen an den Standardwerten können den Integritätsschutz schwächen oder die Kompatibilität beeinträchtigen.',
    NoHostAuthenticationForLocalhost:
        'Überspringt die Prüfung des Host-Schlüssels für localhost. Damit entfällt bei diesen Verbindungen die Prüfung der Serveridentität.',
    NoHostAuthenticationForProxyCommand:
        'Überspringt die Prüfung des Host-Schlüssels für ProxyCommand-Verbindungen. Damit entfällt die Prüfung der Serveridentität, was auf nicht vertrauenswürdigen Wegen unsicher ist.',
    NumberOfPasswordPrompts: 'Legt fest, wie oft nach dem Passwort gefragt wird, bevor SSH aufgibt.',
    ObscureKeystrokeTiming:
        'Sendet Daten in regelmäßigen Abständen, damit das Timing interaktiver Tastatureingaben weniger Informationen preisgibt.',
    PasswordAuthentication: 'Erlaubt die Authentifizierung per Passwort, wenn der Server sie anbietet.',
    PermitLocalCommand:
        'Erlaubt, dass LocalCommand nach dem Verbinden auf Ihrem Computer ausgeführt wird. Aktivieren Sie dies nur bei vertrauenswürdiger Konfiguration.',
    PermitRemoteOpen:
        'Schränkt die Ziele ein, die über eine entfernte SOCKS-Weiterleitung erreichbar sind, zum Beispiel host.example:443.',
    PKCS11Provider:
        'Legt eine lokale PKCS#11-Bibliothek fest, die Schlüssel für die Authentifizierung bereitstellt. Beim Laden einer Bibliothek wird ihr Code ausgeführt.',
    Port: 'Legt den SSH-Port des Ziels fest, zum Beispiel 22.',
    PreferredAuthentications:
        'Legt die Reihenfolge fest, in der SSH die Methoden zur Benutzerauthentifizierung versucht.',
    ProxyCommand:
        'Führt einen lokalen Befehl aus, um die Verbindung zum Server herzustellen. Dabei wird Shell-Code auf Ihrem Computer ausgeführt.',
    ProxyJump: 'Stellt die Verbindung zum Ziel über einen oder mehrere SSH-Jump-Hosts her.',
    ProxyUseFdpass:
        'Erwartet, dass ProxyCommand einen offenen Dateideskriptor der Verbindung an SSH zurückgibt, statt die Daten selbst weiterzuleiten.',
    PubkeyAcceptedAlgorithms:
        'Legt die zulässigen Signaturalgorithmen für die Benutzerauthentifizierung mit öffentlichem Schlüssel fest.',
    PubkeyAuthentication: 'Erlaubt die Authentifizierung mit einem öffentlichen Schlüssel oder Zertifikat.',
    RefuseConnection: 'Bricht vor dem Verbinden ab und zeigt die hier eingegebene Meldung an.',
    RekeyLimit:
        'Legt die Datenmenge und optional die Zeit fest, nach der SSH die Verbindungsschlüssel neu aushandelt, zum Beispiel 1G 1h.',
    RemoteCommand:
        'Führt nach dem Verbinden den angegebenen Befehl auf dem entfernten Host aus. Er läuft mit den Rechten des dortigen Accounts.',
    RemoteForward:
        'Leitet einen entfernten TCP-Port oder Socket an ein lokales Ziel weiter oder erstellt einen entfernten SOCKS-Proxy. Entfernte Listener können Dienste für andere zugänglich machen.',
    RequestTTY: 'Legt fest, ob SSH ein entferntes Terminal anfordert: yes, no, force oder auto.',
    RequiredRSASize:
        'Legt die akzeptierte Mindestgröße von RSA-Schlüsseln in Bit fest. Bei einem höheren Wert werden ältere Schlüssel möglicherweise abgelehnt.',
    RevokedHostKeys:
        'Gibt eine Datei mit widerrufenen Host-Schlüsseln oder eine Schlüssel-Widerrufsliste an. Passende Serverschlüssel werden abgelehnt.',
    SecurityKeyProvider:
        'Legt die lokale Bibliothek für die Kommunikation mit Sicherheitsschlüsseln fest. Beim Laden einer Bibliothek wird ihr Code ausgeführt.',
    SendEnv:
        'Legt fest, welche lokalen Umgebungsvariablen an den Server gesendet werden. Der Server muss sie akzeptieren. Senden Sie keine Geheimnisse.',
    ServerAliveCountMax:
        'Legt fest, wie viele verschlüsselte Server-Alive-Nachrichten unbeantwortet bleiben dürfen, bevor die Verbindung getrennt wird.',
    ServerAliveInterval:
        'Legt fest, nach wie vielen Sekunden Inaktivität eine verschlüsselte Server-Alive-Nachricht gesendet wird. Null deaktiviert dies.',
    SessionType:
        'Verwenden Sie default für eine Shell oder einen Befehl, subsystem für einen Dienst oder none für Weiterleitungen ohne entfernte Sitzung.',
    SetEnv: 'Legt Umgebungsvariablen fest, die an den Server gesendet werden. Der Server muss sie akzeptieren. Senden Sie keine Geheimnisse.',
    StdinNull: 'Liest die Standardeingabe vom Null-Gerät statt vom Terminal oder aufrufenden Prozess.',
    StreamLocalBindMask:
        'Legt die oktale Rechtemaske für einen lokalen Unix-Domain-Socket zur Weiterleitung fest, zum Beispiel 0177.',
    StreamLocalBindUnlink:
        'Entfernt eine vorhandene Unix-Domain-Socket-Datei, bevor am selben Pfad ein Listener für eine Weiterleitung erstellt wird.',
    StrictHostKeyChecking:
        'Steuert das Vertrauen in Serverschlüssel. yes lehnt unbekannte oder geänderte Schlüssel ab. accept-new akzeptiert neue Schlüssel, lehnt geänderte aber ab.',
    SyslogFacility: 'Legt die Syslog-Facility für SSH-Meldungen fest.',
    Tag: 'Weist ein Konfigurations-Tag zu, auf das eine spätere Bedingung Match tagged zutreffen kann.',
    TCPKeepAlive:
        'Erkennt eine unterbrochene Verbindung mit TCP-Keepalive-Paketen. Diese Pakete sind nicht durch die SSH-Verschlüsselung geschützt.',
    Tunnel: 'Fordert die Weiterleitung von IP-Verkehr über ein Tunnelgerät an. Dadurch kann Netzwerkverkehr über den entfernten Host geleitet werden.',
    TunnelDevice: 'Legt die Nummer des lokalen und optional des entfernten Tunnelgeräts fest, zum Beispiel 0:1.',
    UpdateHostKeys:
        'Übernimmt nach der Authentifizierung weitere Host-Schlüssel des Servers, um den Wechsel von Schlüsseln zu unterstützen. Das Vertrauen beruht auf dem bereits geprüften Host-Schlüssel.',
    UseKeychain:
        'Speichert unter macOS Passphrasen privater Schlüssel im Schlüsselbund und ruft sie von dort ab, sofern der SSH-Client von Apple dies unterstützt.',
    User: 'Legt den Accountnamen für die Anmeldung am entfernten Host fest.',
    UserKnownHostsFile:
        'Legt die Dateien des Benutzers mit bekannten Hosts fest, mit denen die Identität von Servern geprüft wird.',
    VerifyHostKeyDNS:
        'Prüft Host-Schlüssel des Servers anhand von SSHFP-DNS-Einträgen. Nur sicher validierten DNS-Einträgen kann automatisch vertraut werden.',
    VersionAddendum: 'Fügt dem Versionsbanner des SSH-Clients Text hinzu. Mit none wird nichts hinzugefügt.',
    VisualHostKey: 'Zeigt den Fingerabdruck des Host-Schlüssels des Servers zum Vergleichen als Grafik an.',
    WarnWeakCrypto:
        'Warnt, wenn eine Verbindung einen Schlüsselaustausch verwendet, der künftig durch Quantencomputer entschlüsselt werden könnte.',
    XAuthLocation: 'Legt den Pfad zum Programm xauth fest, das für die X11-Weiterleitung verwendet wird.',
    Host: 'Wendet die folgenden Einstellungen bis zum nächsten Host oder Match auf Hosts an, die den Mustern entsprechen. Ein Platzhalter oder eine gemeinsame Zeile kann mehrere Hosts betreffen.',
    Include:
        'Liest an dieser Stelle weitere Konfigurationsdateien ein, optional über Pfadmuster. Eingebundene Einstellungen können mehrere Hosts betreffen.',
    Match: 'Wendet die folgenden Einstellungen nur an, wenn die angegebenen Bedingungen zutreffen. Match exec führt einen lokalen Shell-Befehl aus, wenn SSH die Bedingung auswertet.',
    Unknown:
        'Eine unbekannte oder herstellerspezifische Einstellung. Lesen Sie die Dokumentation des jeweiligen SSH-Clients, bevor Sie sie ändern.',
} satisfies typeof englishHelp;
