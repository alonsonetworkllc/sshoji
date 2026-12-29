import type { en } from './en';

export const it: typeof en = {
    algorithmInfo: 'Informazioni sull’algoritmo e sul formato selezionati',
    assignTitle: 'Assegna chiave a host',
    searchHosts: 'Cerca host',
    noHosts: 'Nessun host idoneo trovato.',
    review: 'Rivedi modifiche',
    interrupted: 'Gli host rimanenti sono cambiati. Selezionali di nuovo per continuare.',
    fixPermissions: 'Correggi permessi',
    fixingPermissions: 'Correzione dei permessi…',
    fixFailed: 'Impossibile correggere i permessi. Ricarica e riprova.',
    add: {
        title: 'Aggiungi chiavi',
        generate: 'Genera una coppia di chiavi…',
        generateInfo: 'Crea una nuova chiave privata e una pubblica in ~/.ssh.',
        import: 'Importa chiavi private…',
        importInfo: 'Le copia in ~/.ssh. Puoi anche trascinare i file su questa finestra.',
        file: 'Mostra una chiave salvata altrove…',
        fileInfo: 'La tiene nell’elenco finché non esci. Non viene copiato nulla.',
        folder: 'Aggiungi una cartella di chiavi…',
        folderInfo: 'Elenca le chiavi che contiene ogni volta che apri sshoji. Non viene copiato nulla.',
    },
    folders: {
        title: 'Cartelle',
        add: 'Aggiungi una cartella di chiavi',
        forget: 'Dimentica cartella',
        missing: 'Cartella non trovata: {path}',
        failed: 'Impossibile aggiornare le cartelle salvate. Riprova.',
    },
    trash: 'Sposta nel Cestino',
    trashTitle: 'Spostare questa chiave nel Cestino?',
    trashManyTitle: 'Spostare {count} chiavi nel Cestino?',
    trashManyWarning:
        'Vengono spostati solo questi file. Se tra loro c’è la tua unica chiave privata, potresti perdere l’accesso. Puoi ripristinarli dal Cestino.',
    trashManyFailed: 'Alcune di queste chiavi potrebbero essere già nel Cestino.',
    trashStays: 'Queste chiavi restano, perché sono usate da alcuni host:',
    trashReview: 'Controllo della chiave e delle assegnazioni…',
    trashWarning:
        'Viene spostato solo questo file. Se è la tua unica chiave privata, potresti perdere l’accesso. Puoi ripristinarlo dal Cestino.',
    trashLinked:
        'Prima rimuovi questa chiave da questi host. Per le identità ereditate o predefinite, cambia le impostazioni SSH che la selezionano.',
    trashErrors: {
        busy: 'È in corso il salvataggio di un’altra modifica. Attendi che finisca, poi esamina di nuovo la chiave.',
        outside:
            'Si possono spostare solo i file di chiavi che si trovano direttamente in ~/.ssh. I file di configurazione e di accesso SSH sono protetti.',
        assigned: 'Questa chiave è assegnata a un host. Ricarica Chiavi per vederne le assegnazioni.',
        changed: 'La chiave o la configurazione è cambiata. Ricarica Chiavi ed esaminala di nuovo.',
        incomplete:
            'sshoji non è riuscito a verificare tutte le assegnazioni. Controlla i file di configurazione ignorati e i percorsi di identità non risolti.',
        unsafe: 'Controlla proprietario, permessi e link del file. Si può spostare solo un normale file di chiave di tua proprietà.',
        unavailable: 'Lo spostamento delle chiavi nel Cestino è disponibile solo su macOS e Linux.',
        failed: 'Impossibile spostare questa chiave nel Cestino. Controlla di avere accesso al file e alla sua cartella.',
    },
};
