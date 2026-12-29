import type { en } from './en';

export const de: typeof en = {
    algorithmInfo: 'Über den gewählten Algorithmus und das Format',
    assignTitle: 'Schlüssel Hosts zuweisen',
    searchHosts: 'Hosts suchen',
    noHosts: 'Keine geeigneten Hosts gefunden.',
    review: 'Änderungen prüfen',
    interrupted: 'Die übrigen Hosts wurden geändert. Wählen Sie sie erneut aus, um fortzufahren.',
    fixPermissions: 'Zugriffsrechte korrigieren',
    fixingPermissions: 'Zugriffsrechte werden korrigiert…',
    fixFailed: 'Die Zugriffsrechte konnten nicht korrigiert werden. Laden Sie neu und versuchen Sie es erneut.',
    add: {
        title: 'Schlüssel hinzufügen',
        generate: 'Schlüsselpaar erzeugen…',
        generateInfo: 'Erstellt einen neuen privaten und öffentlichen Schlüssel in ~/.ssh.',
        import: 'Private Schlüssel importieren…',
        importInfo: 'Kopiert sie nach ~/.ssh. Sie können Dateien auch in diesem Fenster ablegen.',
        file: 'Schlüssel von anderem Ort anzeigen…',
        fileInfo: 'Bleibt bis zum Beenden in der Liste. Es wird nichts kopiert.',
        folder: 'Schlüsselordner hinzufügen…',
        folderInfo: 'Listet die enthaltenen Schlüssel bei jedem Öffnen von sshoji auf. Es wird nichts kopiert.',
    },
    folders: {
        title: 'Ordner',
        add: 'Schlüsselordner hinzufügen',
        forget: 'Ordner vergessen',
        missing: 'Ordner nicht gefunden: {path}',
        failed: 'Die gesicherten Ordner konnten nicht aktualisiert werden. Versuchen Sie es erneut.',
    },
    trash: 'In den Papierkorb legen',
    trashTitle: 'Diesen Schlüssel in den Papierkorb legen?',
    trashManyTitle: '{count} Schlüssel in den Papierkorb legen?',
    trashManyWarning:
        'Nur diese Dateien werden in den Papierkorb gelegt. Wenn Ihr einziger privater Schlüssel dabei ist, verlieren Sie möglicherweise den Zugang. Sie können die Dateien aus dem Papierkorb wiederherstellen.',
    trashManyFailed: 'Einige dieser Schlüssel liegen möglicherweise bereits im Papierkorb.',
    trashStays: 'Diese Schlüssel bleiben erhalten, weil Hosts sie verwenden:',
    trashReview: 'Schlüssel und Zuweisungen werden geprüft…',
    trashWarning:
        'Nur diese Datei wird in den Papierkorb gelegt. Wenn sie Ihr einziger privater Schlüssel ist, verlieren Sie möglicherweise den Zugang. Sie können sie aus dem Papierkorb wiederherstellen.',
    trashLinked:
        'Entfernen Sie diesen Schlüssel zuerst von diesen Hosts. Bei geerbten oder standardmäßigen Identitäten ändern Sie die SSH-Einstellungen, die ihn auswählen.',
    trashErrors: {
        busy: 'Eine andere Änderung wird gerade gesichert. Warten Sie, bis sie abgeschlossen ist, und prüfen Sie den Schlüssel dann erneut.',
        outside:
            'Nur Schlüsseldateien direkt in ~/.ssh können in den Papierkorb gelegt werden. SSH-Konfigurations- und Zugangsdateien sind geschützt.',
        assigned: 'Dieser Schlüssel ist einem Host zugewiesen. Laden Sie „Schlüssel“ neu, um die Zuweisungen zu sehen.',
        changed:
            'Der Schlüssel oder die Konfiguration wurde geändert. Laden Sie „Schlüssel“ neu und prüfen Sie ihn erneut.',
        incomplete:
            'sshoji konnte nicht alle Zuweisungen überprüfen. Prüfen Sie übersprungene Konfigurationsdateien und nicht aufgelöste Identitätspfade.',
        unsafe: 'Prüfen Sie Eigentümer, Zugriffsrechte und Links der Datei. Nur eine reguläre Schlüsseldatei, die Ihnen gehört, kann in den Papierkorb gelegt werden.',
        unavailable: 'Schlüssel können nur unter macOS und Linux in den Papierkorb gelegt werden.',
        failed: 'Dieser Schlüssel konnte nicht in den Papierkorb gelegt werden. Prüfen Sie Ihren Zugriff auf die Datei und ihren Ordner.',
    },
};
