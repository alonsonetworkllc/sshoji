import type { Terminal, Theme } from '@/app/workspace/types';
import { apple } from '@/core/platform';

export const en = {
    title: 'Settings',
    hint: 'Choose the language, light or dark mode and the terminal that Connect opens',
    welcome: 'Welcome to sshoji',
    welcomeHelp: 'Choose your language, appearance and terminal. You can change them later in Settings.',
    language: 'Language',
    theme: 'Appearance',
    themes: { system: 'System', light: 'Light', dark: 'Dark' } satisfies Record<Theme, string>,
    terminal: 'Terminal',
    terminalHelp: 'Connect opens your hosts in this app.',
    noTerminals: `No supported terminal was found. Install ${apple ? 'Warp or iTerm' : 'GNOME Terminal or Konsole'}, then open Settings again.`,
    failed: 'Could not read or save your settings. Try again.',
    terminals: {
        warp: 'Warp',
        iterm: 'iTerm',
        terminal: 'Terminal',
        system: 'System default',
        gnomeTerminal: 'GNOME Terminal',
        gnomeConsole: 'GNOME Console',
        ptyxis: 'Ptyxis',
        konsole: 'Konsole',
        ghostty: 'Ghostty',
        kitty: 'Kitty',
        alacritty: 'Alacritty',
        wezterm: 'WezTerm',
        xterm: 'XTerm',
    } satisfies Record<Terminal, string>,
};
