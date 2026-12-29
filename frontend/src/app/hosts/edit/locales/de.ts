import type { en } from '@/app/hosts/edit/locales/en';

export const de: typeof en = {
    create: 'Neuer Host',
    edit: 'Host bearbeiten',
    connection: 'Verbindung',
    summary: 'Leere Einstellungen werden weggelassen.',
    additional: 'Weitere Direktiven',
    target: 'Der Host, den Sie bearbeiten: {alias}',
    hidden: 'Wert ausgeblendet',
    show: '{name} anzeigen',
    saveDraft: 'Sichern',
    options: 'Suchen Sie SSH-Optionen oder bearbeiten Sie den Block als Text.',
    reading: 'Direktiven werden gelesen…',
    all: 'Alle Direktiven',
    loading: 'Block wird geöffnet…',
    defaults: 'Host * trifft auf jeden Host zu. Weiter oben stehende Einstellungen können Vorrang haben.',
    broad: 'Diese Änderung betrifft jeden Host, auf den die ursprüngliche oder die bearbeitete Regel zutrifft.',
    header: 'Bearbeiten Sie diese gemeinsame Host-Zeile unter „Alle Direktiven“.',
    applied: 'Die Änderungen am Block sind in Ihrem Entwurf. Prüfen Sie sie vor dem Sichern.',
    alias: 'Alias',
    identity: 'Identitätsdatei {number}',
    identitiesHelp:
        'Geben Sie die Pfade in der gewünschten Reihenfolge ein. Beim Entfernen eines Pfads wird die Datei nicht gelöscht.',
    addIdentity: 'Identitätsdatei hinzufügen',
    swapIdentity: 'Tauschen',
    replaceIdentity: 'Identitätsdatei {number} durch einen anderen Schlüssel ersetzen',
    replaceIdentityTitle: 'Identitätsdatei {number} ersetzen',
    detachIdentity: 'Identitätsdatei {number} von diesem Host entfernen. Die Datei bleibt auf dem Datenträger.',
    deleteChanged:
        'Die Konfiguration wurde geändert. Es wurde nichts gelöscht. Brechen Sie ab, um die Host-Liste zu aktualisieren.',
    searchKeys: 'Bekannte Schlüssel suchen',
    noKeys: 'Keine passenden Schlüssel.',
    chooseFile: 'Datei auswählen…',
    fileErrors: {
        unsafe: 'ssh verwendet diesen Schlüssel nicht, weil andere Benutzer möglicherweise darauf zugreifen können. Führen Sie chmod 600 für die Datei aus und wählen Sie sie erneut aus.',
        notKey: 'Diese Datei ist kein SSH-Schlüssel, den sshoji lesen kann.',
        unreadable: 'Diese Datei konnte nicht gelesen werden. Prüfen Sie Ihren Zugriff auf die Datei und ihren Ordner.',
        path: 'SSH kann diesen Pfad so nicht verwenden. Benennen Sie die Datei oder den Ordner um und entfernen Sie Sonderzeichen wie % oder *.',
        used: 'Dieser Host verwendet diesen Schlüssel bereits.',
        failed: 'Es konnte keine Datei ausgewählt werden. Versuchen Sie es erneut.',
    },
    moveUp: 'Identitätsdatei {number} nach oben bewegen',
    moveDown: 'Identitätsdatei {number} nach unten bewegen',
    removeIdentity: 'Identitätsdatei {number} entfernen',
    preview: 'Änderungen ansehen',
    previewing: 'Vorschau wird vorbereitet…',
    reviews: {
        edit: 'Änderungen prüfen',
        delete: 'Host löschen',
        restore: 'Frühere Version wiederherstellen',
    },
    locations: {
        edit: 'Ort des Hosts nach dem Sichern',
        delete: 'Nur diesen Host-Block entfernen. Schlüsseldateien bleiben auf dem Datenträger.',
        restore: 'Diese Datei auf den Stand vor dem Sichern zurücksetzen.',
    },
    deleteMany: 'Nur diese Host-Blöcke entfernen. Schlüsseldateien bleiben auf dem Datenträger.',
    deleteNext:
        'Sie haben Hosts in mehreren Dateien ausgewählt. Die nächste Datei wird nach dieser zur Prüfung geöffnet.',
    restoreRemoves: 'Diese Datei gab es vor dem Sichern nicht. Beim Wiederherstellen wird sie entfernt.',
    restoreLater:
        'Die Datei wurde seit diesem Sichern geändert. Beim Wiederherstellen werden auch die hier gezeigten späteren Änderungen rückgängig gemacht.',
    restoreChanged:
        'Die Konfiguration wurde geändert. Es wurde nichts wiederhergestellt. Brechen Sie ab und versuchen Sie es erneut.',
    restoreSame: 'Die Datei entspricht bereits dieser Version.',
    restore: 'Wiederherstellen',
    earlier: 'Weiter oben stehende Regeln können Vorrang haben. Prüfen Sie diese Stellen vor dem Sichern:',
    removed: 'Entfernt',
    added: 'Hinzugefügt',
    back: 'Weiter bearbeiten',
    save: 'Änderungen sichern',
    saving: 'Wird gesichert…',
    retry: 'Erneut versuchen',
    reload: 'Neu laden und Entwurf behalten',
    lost: 'Diese Einstellungen wurden in der Datei geändert, daher wurden Ihre Änderungen daran nicht übernommen: {names}.',
    reloading: 'Wird neu geladen…',
    errors: {
        invalidBlock:
            'Geben Sie genau einen Host-Block mit gültigen Einstellungen ein. Fügen Sie kein weiteres Host, Match oder Include und keinen privaten Schlüssel hinzu.',
        invalidAlias:
            'Geben Sie einen einzelnen Host-Alias oder ein einzelnes Muster ein. Für mehrere Muster verwenden Sie „Alle Direktiven“.',
        invalidDestination: 'Geben Sie einen Hostnamen oder eine IP-Adresse ein.',
        invalidUser: 'Geben Sie einen Anmeldenamen ohne Leerzeichen ein oder lassen Sie das Feld leer.',
        invalidPort: 'Geben Sie eine ganze Zahl zwischen 1 und 65535 ein oder lassen Sie das Feld leer.',
        invalidIdentity:
            'Geben Sie einen Dateipfad in einer Zeile mit höchstens 4096 Byte ein. Prüfen Sie SSH-Tokens und Verweise wie ${VARIABLE}. Verwenden Sie %% für ein Prozentzeichen.',
        collision: 'Dieser Alias wird bereits verwendet. Wählen Sie einen anderen Alias.',
        readOnly:
            'Diese Konfiguration kann nicht mehr bearbeitet werden. Brechen Sie ab, um die aktuellen Hosts zu sehen, oder korrigieren Sie die Datei und laden Sie neu.',
        stale: 'Die Konfiguration wurde geändert. Laden Sie sie neu, um Ihren Entwurf mit der neuesten Version zu vergleichen.',
        unsafe: 'sshoji kann diese Datei nicht sicher ersetzen. Prüfen Sie Eigentümer, Zugriffsrechte und Links.',
        writeFailed:
            'Die Änderungen konnten nicht gesichert werden. Prüfen Sie die Zugriffsrechte der Datei und den freien Speicherplatz.',
        workspaceUnavailable:
            'Die Verknüpfung mit dem Rechner kann nicht aktualisiert werden. Prüfen Sie den Speicher des Arbeitsbereichs und öffnen Sie die Vorschau erneut. Ihre SSH-Datei ist unverändert.',
        noChanges: 'Es gibt keine Änderungen für eine Vorschau.',
        limit: 'Die Änderung überschreitet die zulässige Größe oder Anzahl von Einträgen. Verkleinern Sie sie und versuchen Sie es erneut.',
        backupUnavailable:
            'Das Backup dieser Version fehlt oder kann nicht sicher gelesen werden. Prüfen Sie die Dateien in ~/.sshoji/backups.',
        incomplete:
            'sshoji konnte die Konfiguration mit dieser Version nicht vollständig lesen, daher wurde sie nicht wiederhergestellt.',
        failed: 'Die Anfrage konnte nicht abgeschlossen werden. Prüfen Sie die Konfiguration, bevor Sie es erneut versuchen.',
    },
};
