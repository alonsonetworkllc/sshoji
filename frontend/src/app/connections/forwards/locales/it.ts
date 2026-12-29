import { apple } from '@/core/platform';
import type { en } from './en';

const computer = apple ? 'Mac' : 'computer';

export const it: typeof en = {
    title: 'Inoltri di porte',
    count: 'Inoltri di porte attivi: {count}',
    sections: {
        favorites: 'Preferiti',
        active: 'Altri attivi',
        others: 'Altri',
    },
    noFavorites: 'Contrassegna un inoltro con la stella per tenerlo qui.',
    empty: 'Nessun inoltro di porta. Aggiungine uno da un host in Host.',
    openHost: 'Mostra questo host',
    favorite: 'Aggiungi l’inoltro della porta {port} ai preferiti',
    unfavorite: 'Rimuovi l’inoltro della porta {port} dai preferiti',
    add: 'Aggiungi inoltro di porta',
    addHint: `Raggiungi una porta del server da questo ${computer}`,
    edit: 'Modifica inoltro della porta {port}',
    remove: 'Rimuovi inoltro della porta {port}',
    removeHint: 'Elimina questo inoltro salvato, così un altro host può usare la porta',
    toggle: 'Inoltro della porta {port}',
    start: `Apri questa porta su questo ${computer}`,
    stop: `Chiudi questa porta su questo ${computer}`,
    states: {
        off: 'Non connesso',
        starting: 'Connessione al server…',
        running: `Connesso. La porta è aperta su questo ${computer}.`,
        failed: 'Impossibile connettersi',
    },
    running: 'Inoltro di porta attivo',
    here: `Su questo ${computer}`,
    hereOpen: `Su questo ${computer}, aperta ad altri dispositivi`,
    there: 'Dal server',
    listenPort: `Porta su questo ${computer}`,
    targetHost: 'Host a cui si connette il server',
    targetHostHelp: `Il tuo ${computer} non contatta mai questo host. Usa localhost per il server stesso o qualsiasi host che il server può raggiungere, ad esempio pg.private.corp.`,
    targetPort: 'Porta su quell’host',
    openToNetwork: 'Consenti connessioni da altri dispositivi',
    openToNetworkHelp: `Resta in ascolto su 0.0.0.0 anziché solo su localhost, quindi chiunque possa raggiungere questo ${computer} in rete può usare questa porta.`,
    label: 'Etichetta',
    save: 'Salva inoltro di porta',
    test: 'Verifica inoltro della porta {port}',
    tests: {
        hint: 'Controlla se il server può raggiungere {target}',
        pending: 'Richiesta al server di raggiungere {target}…',
        success: 'Il server può raggiungere {target}.',
        refused: '{target} ha rifiutato la connessione. Controlla la porta e che il servizio sia in esecuzione.',
        unknownName: 'Il server non trova il nome {host}. Controlla l’ortografia e il DNS del server.',
        noAnswer: '{target} non ha risposto al server. Un firewall potrebbe bloccare la connessione.',
        forbidden: 'Il server non consente l’inoltro di porte verso {target}.',
        authentication:
            'Il server non ha accettato la tua chiave. Se la chiave ha una passphrase, aggiungi prima la chiave a ssh-agent.',
        hostKey:
            'La chiave del server è sconosciuta o è cambiata. Controllala con Verifica connessione o nel terminale.',
        unreachable: 'Impossibile raggiungere il server.',
        stale: 'La configurazione dell’host è cambiata. Ricarica e riprova.',
        failed: 'Impossibile verificare questo inoltro di porta.',
    },
    listenPortLimit: 'Inserisci una porta da 1024 a 65535.',
    targetPortLimit: 'Inserisci una porta da 1 a 65535.',
    targetHostInvalid: 'Inserisci un nome host o un indirizzo IP.',
    labelLimit: 'Usa al massimo 80 caratteri.',
    taken: 'La porta {port} è già salvata per {alias}.',
    conflict: 'Questa porta è già salvata per un altro host.',
    failures: {
        portInUse: `Un’altra app su questo ${computer} sta usando questa porta.`,
        authentication:
            'Il server non ha accettato la tua chiave. Se la chiave ha una passphrase, aggiungi prima la chiave a ssh-agent.',
        hostKey:
            'La chiave del server è sconosciuta o è cambiata. Controllala con Verifica connessione o nel terminale.',
        unreachable: 'Impossibile raggiungere il server.',
        stopped: 'La connessione al server è terminata.',
        failed: 'Impossibile avviare questo inoltro di porta.',
    },
};
