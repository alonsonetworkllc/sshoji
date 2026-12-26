import { apple } from '@/core/platform';
import { en } from './en';

export const es: typeof en = {
    title: 'Ajustes',
    hint: 'Elegir el modo claro u oscuro y la terminal que abre Conectar',
    theme: 'Apariencia',
    themes: { system: 'Sistema', light: 'Claro', dark: 'Oscuro' },
    terminal: 'Terminal',
    terminalHelp: 'Conectar abre tus hosts en esta aplicación.',
    noTerminals: `No se encontró ninguna terminal compatible. Instala ${apple ? 'Warp o iTerm' : 'GNOME Terminal o Konsole'} y vuelve a abrir Ajustes.`,
    failed: 'No se pudieron leer o guardar tus ajustes. Inténtalo de nuevo.',
    terminals: { ...en.terminals, system: 'Predeterminada del sistema', gnomeConsole: 'Consola de GNOME' },
};
