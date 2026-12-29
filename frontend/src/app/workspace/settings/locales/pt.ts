import { apple } from '@/core/platform';
import { en } from './en';

export const pt: typeof en = {
    title: 'Ajustes',
    hint: 'Escolher o idioma, o modo claro ou escuro e o terminal que Conectar abre',
    welcome: 'Boas-vindas ao sshoji',
    welcomeHelp: 'Escolha o idioma, a aparência e o terminal. Você pode mudá-los depois em Ajustes.',
    language: 'Idioma',
    theme: 'Aparência',
    themes: { system: 'Sistema', light: 'Claro', dark: 'Escuro' },
    terminal: 'Terminal',
    terminalHelp: 'Conectar abre seus hosts neste aplicativo.',
    noTerminals: `Nenhum terminal compatível foi encontrado. Instale o ${apple ? 'Warp ou o iTerm' : 'GNOME Terminal ou o Konsole'} e abra os Ajustes de novo.`,
    failed: 'Não foi possível ler ou salvar seus ajustes. Tente de novo.',
    terminals: { ...en.terminals, system: 'Padrão do sistema', gnomeConsole: 'Console do GNOME' },
};
