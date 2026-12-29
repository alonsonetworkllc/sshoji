import { apple } from '@/core/platform';
import { en } from './en';

export const de: typeof en = {
    title: 'Einstellungen',
    hint: 'Sprache, heller oder dunkler Modus und das Terminal, das „Verbinden“ öffnet',
    welcome: 'Willkommen bei sshoji',
    welcomeHelp:
        'Wählen Sie Sprache, Erscheinungsbild und Terminal. Sie können sie später in den Einstellungen ändern.',
    language: 'Sprache',
    theme: 'Erscheinungsbild',
    themes: { system: 'System', light: 'Hell', dark: 'Dunkel' },
    terminal: 'Terminal',
    terminalHelp: '„Verbinden“ öffnet Ihre Hosts in dieser App.',
    noTerminals: `Kein unterstütztes Terminal gefunden. Installieren Sie ${apple ? 'Warp oder iTerm' : 'GNOME Terminal oder Konsole'} und öffnen Sie die Einstellungen erneut.`,
    failed: 'Ihre Einstellungen konnten nicht gelesen oder gesichert werden. Versuchen Sie es erneut.',
    terminals: { ...en.terminals, system: 'Systemstandard', gnomeConsole: 'GNOME Konsole' },
};
