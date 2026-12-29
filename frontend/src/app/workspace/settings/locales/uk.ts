import { apple } from '@/core/platform';
import { en } from './en';

export const uk: typeof en = {
    title: 'Параметри',
    hint: 'Вибрати мову, світлий або темний режим і термінал, який відкриває «Під’єднатися»',
    welcome: 'Вітаємо в sshoji',
    welcomeHelp: 'Виберіть мову, вигляд і термінал. Згодом їх можна змінити в «Параметрах».',
    language: 'Мова',
    theme: 'Вигляд',
    themes: { system: 'Системний', light: 'Світлий', dark: 'Темний' },
    terminal: 'Термінал',
    terminalHelp: 'Кнопка «Під’єднатися» відкриває хости в цій програмі.',
    noTerminals: `Не знайдено підтримуваного термінала. Установіть ${apple ? 'Warp або iTerm' : 'GNOME Terminal або Konsole'} і знову відкрийте «Параметри».`,
    failed: 'Не вдалося прочитати або зберегти параметри. Спробуйте ще раз.',
    terminals: { ...en.terminals, terminal: 'Термінал', system: 'Типовий для системи' },
};
