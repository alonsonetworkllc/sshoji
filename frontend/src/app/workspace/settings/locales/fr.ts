import { apple } from '@/core/platform';
import { en } from './en';

export const fr: typeof en = {
    title: 'Réglages',
    hint: 'Choisir la langue, le mode clair ou sombre et le terminal ouvert par « Se connecter »',
    welcome: 'Bienvenue dans sshoji',
    welcomeHelp:
        'Choisissez votre langue, l’apparence et le terminal. Vous pourrez les modifier plus tard dans les Réglages.',
    language: 'Langue',
    theme: 'Apparence',
    themes: { system: 'Système', light: 'Clair', dark: 'Sombre' },
    terminal: 'Terminal',
    terminalHelp: '« Se connecter » ouvre vos hôtes dans cette application.',
    noTerminals: `Aucun terminal pris en charge n’a été trouvé. Installez ${apple ? 'Warp ou iTerm' : 'GNOME Terminal ou Konsole'}, puis rouvrez les Réglages.`,
    failed: 'Impossible de lire ou d’enregistrer vos réglages. Réessayez.',
    terminals: { ...en.terminals, system: 'Par défaut du système', gnomeConsole: 'Console GNOME' },
};
