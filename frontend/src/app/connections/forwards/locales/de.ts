import { apple } from '@/core/platform';
import type { en } from './en';

const computer = apple ? 'Mac' : 'Computer';

export const de: typeof en = {
    title: 'Portweiterleitungen',
    count: 'Aktive Portweiterleitungen: {count}',
    sections: {
        favorites: 'Favoriten',
        active: 'Ebenfalls aktiv',
        others: 'Weitere',
    },
    noFavorites: 'Markieren Sie eine Portweiterleitung mit dem Stern, um sie hier zu behalten.',
    empty: 'Noch keine Portweiterleitungen. Fügen Sie eine bei einem Host unter „Hosts“ hinzu.',
    openHost: 'Diesen Host anzeigen',
    favorite: 'Portweiterleitung {port} zu Favoriten hinzufügen',
    unfavorite: 'Portweiterleitung {port} aus Favoriten entfernen',
    add: 'Portweiterleitung hinzufügen',
    addHint: `Einen Port auf dem Server von diesem ${computer} aus erreichen`,
    edit: 'Portweiterleitung {port} bearbeiten',
    remove: 'Portweiterleitung {port} entfernen',
    removeHint: 'Diese gesicherte Portweiterleitung löschen, damit ein anderer Host den Port verwenden kann',
    toggle: 'Portweiterleitung {port}',
    start: `Diesen Port auf diesem ${computer} öffnen`,
    stop: `Diesen Port auf diesem ${computer} schließen`,
    states: {
        off: 'Nicht verbunden',
        starting: 'Verbindung zum Server wird hergestellt…',
        running: `Verbunden. Der Port ist auf diesem ${computer} geöffnet.`,
        failed: 'Verbindung konnte nicht hergestellt werden',
    },
    running: 'Portweiterleitung aktiv',
    here: `Auf diesem ${computer}`,
    hereOpen: `Auf diesem ${computer}, offen für andere Geräte`,
    there: 'Vom Server aus',
    listenPort: `Port auf diesem ${computer}`,
    targetHost: 'Host, mit dem sich der Server verbindet',
    targetHostHelp: `Ihr ${computer} kontaktiert diesen Host nie. Verwenden Sie localhost für den Server selbst oder einen beliebigen Host, den der Server erreichen kann, zum Beispiel pg.private.corp.`,
    targetPort: 'Port auf diesem Host',
    openToNetwork: 'Anderen Geräten Verbindungen erlauben',
    openToNetworkHelp: `Lauscht auf 0.0.0.0 statt nur auf localhost. Jeder, der diesen ${computer} im Netzwerk erreichen kann, kann daher diesen Port verwenden.`,
    label: 'Bezeichnung',
    save: 'Portweiterleitung sichern',
    test: 'Portweiterleitung {port} testen',
    tests: {
        hint: 'Prüfen, ob der Server {target} erreichen kann',
        pending: 'Server versucht, {target} zu erreichen…',
        success: 'Der Server kann {target} erreichen.',
        refused: '{target} hat die Verbindung abgelehnt. Prüfen Sie den Port und ob der Dienst läuft.',
        unknownName:
            'Der Server kann den Namen {host} nicht finden. Prüfen Sie die Schreibweise und das DNS des Servers.',
        noAnswer: '{target} hat dem Server nicht geantwortet. Möglicherweise blockiert eine Firewall die Verbindung.',
        forbidden: 'Der Server erlaubt keine Portweiterleitung zu {target}.',
        authentication:
            'Der Server hat Ihren Schlüssel nicht akzeptiert. Wenn der Schlüssel eine Passphrase hat, fügen Sie ihn zuerst zu ssh-agent hinzu.',
        hostKey:
            'Der Serverschlüssel ist unbekannt oder hat sich geändert. Prüfen Sie ihn mit „Verbindung testen“ oder in Ihrem Terminal.',
        unreachable: 'Der Server konnte nicht erreicht werden.',
        stale: 'Die Host-Konfiguration wurde geändert. Laden Sie neu und versuchen Sie es erneut.',
        failed: 'Diese Portweiterleitung konnte nicht getestet werden.',
    },
    listenPortLimit: 'Geben Sie einen Port von 1024 bis 65535 ein.',
    targetPortLimit: 'Geben Sie einen Port von 1 bis 65535 ein.',
    targetHostInvalid: 'Geben Sie einen Hostnamen oder eine IP-Adresse ein.',
    labelLimit: 'Verwenden Sie höchstens 80 Zeichen.',
    taken: 'Port {port} ist bereits für {alias} gesichert.',
    conflict: 'Dieser Port ist bereits für einen anderen Host gesichert.',
    failures: {
        portInUse: `Eine andere App auf diesem ${computer} verwendet diesen Port.`,
        authentication:
            'Der Server hat Ihren Schlüssel nicht akzeptiert. Wenn der Schlüssel eine Passphrase hat, fügen Sie ihn zuerst zu ssh-agent hinzu.',
        hostKey:
            'Der Serverschlüssel ist unbekannt oder hat sich geändert. Prüfen Sie ihn mit „Verbindung testen“ oder in Ihrem Terminal.',
        unreachable: 'Der Server konnte nicht erreicht werden.',
        stopped: 'Die Verbindung zum Server wurde beendet.',
        failed: 'Diese Portweiterleitung konnte nicht gestartet werden.',
    },
};
