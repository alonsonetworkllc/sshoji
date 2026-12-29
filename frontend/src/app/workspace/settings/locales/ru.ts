import { apple } from '@/core/platform';
import type { en } from './en';

export const ru: typeof en = {
    title: 'Настройки',
    hint: 'Выберите язык, светлое или тёмное оформление и терминал, который открывает кнопка «Подключиться»',
    welcome: 'Добро пожаловать в sshoji',
    welcomeHelp: 'Выберите язык, оформление и терминал. Позже их можно изменить в настройках.',
    language: 'Язык',
    theme: 'Оформление',
    themes: { system: 'Системное', light: 'Светлое', dark: 'Тёмное' },
    terminal: 'Терминал',
    terminalHelp: 'Кнопка «Подключиться» открывает хосты в этом приложении.',
    noTerminals: `Поддерживаемый терминал не найден. Установите ${apple ? 'Warp или iTerm' : 'GNOME Terminal или Konsole'} и снова откройте настройки.`,
    failed: 'Не удалось прочитать или сохранить настройки. Попробуйте снова.',
    terminals: {
        warp: 'Warp',
        iterm: 'iTerm',
        terminal: 'Терминал',
        system: 'По умолчанию в системе',
        gnomeTerminal: 'GNOME Terminal',
        gnomeConsole: 'GNOME Console',
        ptyxis: 'Ptyxis',
        konsole: 'Konsole',
        ghostty: 'Ghostty',
        kitty: 'Kitty',
        alacritty: 'Alacritty',
        wezterm: 'WezTerm',
        xterm: 'XTerm',
    },
};
