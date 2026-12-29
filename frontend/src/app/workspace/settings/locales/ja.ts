import { apple } from '@/core/platform';
import { en } from './en';

export const ja: typeof en = {
    title: '設定',
    hint: '言語、外観モード、「接続」で開くターミナルを選択',
    welcome: 'sshojiへようこそ',
    welcomeHelp: '言語、外観、ターミナルを選択してください。後から「設定」で変更できます。',
    language: '言語',
    theme: '外観',
    themes: { system: 'システム', light: 'ライト', dark: 'ダーク' },
    terminal: 'ターミナル',
    terminalHelp: '「接続」を選ぶと、ホストがこのアプリで開きます。',
    noTerminals: `対応しているターミナルが見つかりませんでした。${apple ? 'WarpまたはiTerm' : 'GNOME TerminalまたはKonsole'}をインストールしてから、もう一度「設定」を開いてください。`,
    failed: '設定の読み込みまたは保存ができませんでした。もう一度お試しください。',
    terminals: {
        ...en.terminals,
        terminal: 'ターミナル',
        system: 'システムのデフォルト',
        gnomeConsole: 'GNOMEコンソール',
    },
};
