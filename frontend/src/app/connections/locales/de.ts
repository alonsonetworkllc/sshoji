import type { en } from './en';

export const de: typeof en = {
    connect: 'Verbinden',
    connectAll: 'Mit {count} Hosts verbinden',
    connectHint: '{alias} in Ihrem Terminal öffnen',
    connectFailed: 'Verbindung mit {alias} konnte nicht hergestellt werden.',
    ping: 'Ping',
    pingHint: 'Prüfen, ob der Server antwortet, ohne sich anzumelden',
    pinging: 'Server wird geprüft…',
    reachable: 'In {ms} ms erreichbar',
    proxied:
        'Dieser Host wird über einen anderen Server verbunden und kann daher nicht direkt angepingt werden. Verwenden Sie stattdessen „Verbinden“.',
    errors: {
        terminalMissing:
            'Das ausgewählte Terminal ist nicht installiert. Wählen Sie in den Einstellungen ein anderes aus.',
        unavailable:
            'Der lokale Speicher ist nicht verfügbar. Prüfen Sie die Zugriffsrechte und versuchen Sie es erneut.',
        stale: 'Die Host-Konfiguration wurde geändert. Laden Sie neu und versuchen Sie es erneut.',
        invalid: 'Dieser Host kann hier nicht verwendet werden. Prüfen Sie seinen Alias.',
        conflict: 'Dies wurde an anderer Stelle geändert. Laden Sie neu und versuchen Sie es erneut.',
        failed: 'Etwas ist schiefgelaufen. Versuchen Sie es erneut.',
    },
    test: 'Verbindung testen',
    testDraft: 'Ungesicherte Änderungen testen',
    pending: 'Verbindung wird getestet…',
    success: 'Verbunden und authentifiziert.',
    stale: 'Die Host-Konfiguration wurde geändert. Laden Sie neu und versuchen Sie es erneut.',
    unsupported: 'Es konnte keine sichere Verbindung vorbereitet werden.',
    unsupportedDirective: 'sshoji kann keine Verbindung zu Hosts herstellen, die diese Einstellung verwenden:',
    unsupportedOption: 'sshoji kann mit einer Einstellung in dieser Konfiguration keine Verbindung herstellen.',
    untrustedConfig:
        'Die SSH-Konfiguration konnte nicht vollständig gelesen werden oder stammt aus unsicheren Quellen.',
    ambiguousTarget: 'Wählen Sie einen Host mit genau einem Alias ohne Platzhalter.',
    conditionalConfig: 'sshoji kann mit bedingter SSH-Konfiguration keine Verbindung herstellen.',
    missingUser: 'Für diesen Host ist kein Benutzer konfiguriert.',
    invalidTarget: 'Host oder Benutzer enthält einen Wert, der nicht sicher aufgelöst werden kann.',
    invalidPort: 'Der konfigurierte Port ist keine unterstützte Portnummer.',
    missingIdentity: 'Für diesen Host ist keine Identitätsdatei konfiguriert.',
    multipleIdentities:
        'Es sind mehrere Identitätsdateien konfiguriert. Testen Sie eine bestimmte Zuweisung unter „Schlüssel“.',
    multipleIdentitiesDraft:
        'Es sind mehrere Identitätsdateien konfiguriert. Sichern Sie zuerst und testen Sie dann eine bestimmte Zuweisung unter „Schlüssel“.',
    unresolvedIdentity: 'Der Pfad der Identitätsdatei kann nicht sicher aufgelöst werden.',
    identityNotAssigned: 'Die ausgewählte Identität ist diesem Host nicht zugewiesen.',
    identityUnavailable: 'Die Identitätsdatei konnte nicht sicher gelesen werden.',
    identityUnprotected: 'Die Identitätsdatei ist nicht ausreichend geschützt.',
    identityUnsupported: 'Die Identität muss ein verfügbarer privater Schlüssel in einem unterstützten Format sein.',
    missingSshFolder: 'Der Ordner ~/.ssh ist noch nicht vorhanden. Sichern Sie diesen Host und testen Sie ihn dann.',
    unreachable: 'Der Server konnte nicht erreicht werden.',
    timeout: 'Zeitüberschreitung bei der Verbindung.',
    hostKey: 'Der Serverschlüssel konnte nicht anhand von known_hosts überprüft werden.',
    unknownHost:
        'Dieser Server ist noch nicht in known_hosts eingetragen. Testen Sie erneut, um seinen Schlüssel zu prüfen.',
    changedHostKey:
        'known_hosts enthält einen anderen Schlüssel für diesen Server. Stellen Sie keine Verbindung her, bis Sie wissen, warum sich der Schlüssel geändert hat.',
    lockedIdentity: 'Der Schlüssel {path} ist mit einer Passphrase geschützt.',
    jump: 'Jump-Host {server}:',
    jumpProblems: {
        missingUser:
            'Es ist kein Benutzer konfiguriert. Fügen Sie einen zum zugehörigen Host hinzu oder legen Sie einen Host für diesen Server an.',
        missingIdentity:
            'Es ist keine Identitätsdatei konfiguriert. Fügen Sie eine zum zugehörigen Host hinzu oder legen Sie einen Host für diesen Server an.',
        multipleIdentities:
            'Es sind mehrere Identitätsdateien konfiguriert. Behalten Sie im zugehörigen Host nur eine.',
    },
    forwardingDenied: 'Er hat den Schlüssel akzeptiert, erlaubt aber keine Verbindungen zu anderen Servern.',
    jumpLoop: 'ProxyJump führt zu einem Server zurück, der bereits auf dem Weg liegt.',
    replace: {
        title: 'Der Schlüssel dieses Servers hat sich geändert',
        confirm: 'Schlüssel ersetzen',
        warning:
            'Möglicherweise fängt jemand diese Verbindung ab. Der Schlüssel kann sich auch ändern, wenn der Server neu installiert wird. Gleichen Sie den neuen Fingerabdruck mit dem Eigentümer des Servers ab, bevor Sie den Schlüssel ersetzen.',
        saved: 'In known_hosts gespeichert:',
        presented: 'Jetzt vom Server gezeigt:',
        effect: 'Beim Ersetzen werden die oben gezeigten gespeicherten Schlüssel für diese Adresse aus ~/.ssh/known_hosts entfernt und der neue hinzugefügt.',
        errors: {
            expired:
                'Der Server hat inzwischen einen anderen Schlüssel gezeigt. Schließen Sie dieses Fenster und versuchen Sie es erneut.',
            changed:
                'known_hosts wurde seit dieser Prüfung geändert. Es wurde nichts ersetzt. Schließen Sie dieses Fenster und versuchen Sie es erneut.',
            failed: 'Der Schlüssel in known_hosts konnte nicht ersetzt werden. Es wurde nichts geändert.',
        },
    },
    passphrase: {
        title: 'Passphrase dieses Schlüssels eingeben',
        label: 'Passphrase',
        confirm: 'Schlüssel entsperren',
        explain: 'sshoji behält sie bis zum Beenden im Arbeitsspeicher und sichert sie niemals.',
        required: 'Geben Sie die Passphrase ein.',
        errors: {
            wrong: 'Diese Passphrase ist falsch. Versuchen Sie es erneut.',
            expired:
                'sshoji benötigt diese Passphrase nicht mehr. Schließen Sie dieses Fenster und versuchen Sie es erneut.',
            unsupported: 'sshoji kann keinen Schlüssel öffnen, der mit dieser Art der Verschlüsselung geschützt ist.',
            failed: 'Die Schlüsseldatei konnte nicht gelesen werden.',
        },
    },
    trust: {
        title: 'Diesem Server vertrauen?',
        confirm: 'Server vertrauen',
        explain:
            'Dieser Server ist noch nicht in known_hosts eingetragen. Prüfen Sie, ob sein Fingerabdruck mit dem übereinstimmt, den Sie vom Eigentümer erhalten haben.',
        effect: 'Wenn Sie ihm vertrauen, wird dieser Schlüssel zu ~/.ssh/known_hosts hinzugefügt.',
        errors: {
            expired:
                'Der Server hat inzwischen einen anderen Schlüssel gezeigt. Schließen Sie dieses Fenster und versuchen Sie es erneut.',
            changed:
                'known_hosts enthält jetzt einen anderen Schlüssel für diesen Server. Es wurde nichts hinzugefügt.',
            failed: 'Der Schlüssel konnte nicht zu known_hosts hinzugefügt werden. Dem Server wird nicht vertraut.',
        },
    },
    authentication: 'Der Server hat den Schlüssel nicht akzeptiert.',
    failed: 'Verbindung konnte nicht hergestellt werden.',
};
