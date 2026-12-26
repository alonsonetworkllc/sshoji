import type { Terminal, Theme } from '@/app/workspace/types';

export const en = {
    title: 'Settings',
    hint: 'Choose light or dark mode and the terminal that Connect opens',
    theme: 'Appearance',
    themes: { system: 'System', light: 'Light', dark: 'Dark' } satisfies Record<Theme, string>,
    terminal: 'Terminal',
    terminalHelp: 'Connect opens your hosts in this app.',
    noTerminals: 'No supported terminal was found. Install Warp or iTerm, then open Settings again.',
    failed: 'Could not read or save your settings. Try again.',
    terminals: { warp: 'Warp', iterm: 'iTerm', terminal: 'Terminal' } satisfies Record<Terminal, string>,
};
