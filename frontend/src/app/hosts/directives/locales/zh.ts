import type { en } from '@/app/hosts/directives/locales/en';
import { help } from './help-zh';

export const zh: typeof en = {
    help,
    title: '所有指令',
    warning: '更改会影响此配置块匹配的所有主机。sshoji 绝不会运行这些设置中的命令，但 SSH 可能会在你连接时运行它们。',
    fields: '字段',
    source: '配置块文本',
    block: 'Host 配置块',
    scope: '仅编辑一个 Host 配置块。不要添加 Host 或 Match 部分，也不要更改 Include 行。',
    search: '搜索指令',
    hint: '输入值或拨动开关，即可为此配置块设置该项。移除设置则保持未指定状态。',
    unset: '未设置',
    yes: '是',
    no: '否',
    configured: '在此配置块中',
    available: '可用指令',
    empty: '没有匹配的指令。你可以在“配置块文本”中输入自定义选项。',
    repeat: '重复添加 {name}',
    remove: '移除 {name}',
    apply: '应用更改',
    applying: '正在检查更改…',
};
