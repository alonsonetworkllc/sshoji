import type { en } from '@/app/hosts/directives/locales/en';
import { help } from './help-it';

export const it: typeof en = {
    help,
    title: 'Tutte le direttive',
    warning:
        'Le modifiche si applicano a tutti gli host che corrispondono a questo blocco. sshoji non esegue mai i comandi presenti in queste impostazioni, ma SSH potrebbe eseguirli quando ti connetti.',
    fields: 'Campi',
    source: 'Testo del blocco',
    block: 'Blocco Host',
    scope: 'Modifica un solo blocco Host. Non aggiungere sezioni Host o Match e non cambiare le righe Include.',
    search: 'Cerca direttive',
    hint: 'Inserisci un valore o usa un interruttore per impostarlo in questo blocco. Rimuovi un’impostazione per lasciarla non specificata.',
    unset: 'Non impostato',
    yes: 'Sì',
    no: 'No',
    configured: 'In questo blocco',
    available: 'Direttive disponibili',
    empty: 'Nessuna direttiva corrispondente. Puoi inserire opzioni personalizzate in Testo del blocco.',
    repeat: 'Ripeti {name}',
    remove: 'Rimuovi {name}',
    apply: 'Applica modifiche',
    applying: 'Controllo delle modifiche…',
};
