import { apple } from '@/core/platform';
import type { en } from './en';

const trash = apple ? '废纸篓' : '回收站';

export const zh: typeof en = {
    algorithmInfo: '关于所选算法和格式',
    assignTitle: '将密钥分配给主机',
    searchHosts: '搜索主机',
    noHosts: '未找到符合条件的主机。',
    review: '检查更改',
    interrupted: '其余主机已更改。请重新选择以继续。',
    fixPermissions: '修复权限',
    fixingPermissions: '正在修复权限…',
    fixFailed: '无法修复权限。请重新加载后重试。',
    add: {
        title: '添加密钥',
        generate: '生成密钥对…',
        generateInfo: '在 ~/.ssh 中创建新的私钥和公钥。',
        import: '导入私钥…',
        importInfo: '将私钥复制到 ~/.ssh。你也可以将文件拖放到此窗口。',
        file: '显示存放在别处的密钥…',
        fileInfo: '在你退出应用前会一直列出。不会复制任何内容。',
        folder: '添加密钥文件夹…',
        folderInfo: '每次打开 sshoji 时列出其中的密钥。不会复制任何内容。',
    },
    folders: {
        title: '文件夹',
        add: '添加密钥文件夹',
        forget: '不再列出',
        missing: '未找到文件夹：{path}',
        failed: '无法更新已保存的文件夹。请重试。',
    },
    trash: `移到${trash}`,
    trashTitle: `将此密钥移到${trash}？`,
    trashManyTitle: `将 {count} 个密钥移到${trash}？`,
    trashManyWarning: `仅移动这些文件。如果其中包含你唯一的私钥，你可能会失去访问权限。你可以从${trash}中将它们放回。`,
    trashManyFailed: `其中部分密钥可能已在${trash}中。`,
    trashStays: '以下密钥会保留，因为有主机正在使用：',
    trashReview: '正在检查密钥和分配…',
    trashWarning: `仅移动此文件。如果这是你唯一的私钥，你可能会失去访问权限。你可以从${trash}中将它放回。`,
    trashLinked: '请先从这些主机中移除此密钥。对于继承或默认的身份，请更改选用它的 SSH 设置。',
    trashErrors: {
        busy: '正在保存另一项更改。请等待其完成，然后重新检查密钥。',
        outside: '只能移动直接位于 ~/.ssh 中的密钥文件。SSH 配置和访问文件受到保护。',
        assigned: '此密钥已分配给主机。请重新加载“密钥”以查看其分配。',
        changed: '密钥或配置已更改。请重新加载“密钥”并再次检查。',
        incomplete: 'sshoji 无法核实所有分配。请检查已跳过的配置文件和未解析的身份路径。',
        unsafe: '请检查文件的所有者、权限和链接。只能移动归你所有的普通密钥文件。',
        unavailable: `仅可在 macOS 和 Linux 上将密钥移到${trash}。`,
        failed: `无法将此密钥移到${trash}。请检查你对该文件及其所在文件夹的访问权限。`,
    },
};
