import { apple } from '@/core/platform';
import { en } from './en';

export const it: typeof en = {
    title: 'Impostazioni',
    hint: 'Scegli la lingua, la modalità chiara o scura e il terminale aperto da Connetti',
    welcome: 'Ti diamo il benvenuto in sshoji',
    welcomeHelp: 'Scegli lingua, aspetto e terminale. Puoi cambiarli in seguito in Impostazioni.',
    language: 'Lingua',
    theme: 'Aspetto',
    themes: { system: 'Sistema', light: 'Chiaro', dark: 'Scuro' },
    terminal: 'Terminale',
    terminalHelp: 'Connetti apre i tuoi host in questa app.',
    noTerminals: `Nessun terminale supportato trovato. Installa ${apple ? 'Warp o iTerm' : 'GNOME Terminal o Konsole'}, poi riapri Impostazioni.`,
    failed: 'Impossibile leggere o salvare le impostazioni. Riprova.',
    terminals: {
        ...en.terminals,
        terminal: 'Terminale',
        system: 'Predefinito di sistema',
        gnomeConsole: 'Console di GNOME',
    },
};
