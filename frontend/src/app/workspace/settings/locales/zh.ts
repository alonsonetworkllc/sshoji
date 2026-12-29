import { apple } from '@/core/platform';
import { en } from './en';

export const zh: typeof en = {
    title: '设置',
    hint: '选择语言、浅色或深色模式，以及“连接”所打开的终端',
    welcome: '欢迎使用 sshoji',
    welcomeHelp: '选择语言、外观和终端。以后可以在“设置”中更改。',
    language: '语言',
    theme: '外观',
    themes: { system: '跟随系统', light: '浅色', dark: '深色' },
    terminal: '终端',
    terminalHelp: '“连接”会在此应用中打开你的主机。',
    noTerminals: `未找到受支持的终端。请安装 ${apple ? 'Warp 或 iTerm' : 'GNOME Terminal 或 Konsole'}，然后重新打开“设置”。`,
    failed: '无法读取或保存设置。请重试。',
    terminals: { ...en.terminals, terminal: '终端', system: '系统默认' },
};
