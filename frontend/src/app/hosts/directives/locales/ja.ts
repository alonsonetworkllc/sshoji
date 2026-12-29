import type { en } from '@/app/hosts/directives/locales/en';
import { help } from './help-ja';

export const ja: typeof en = {
    help,
    title: 'すべてのディレクティブ',
    warning:
        '変更は、このブロックに一致するすべてのホストに影響します。sshojiがこれらの設定内のコマンドを実行することはありませんが、接続時にSSHが実行する場合があります。',
    fields: 'フィールド',
    source: 'ブロックのテキスト',
    block: 'Hostブロック',
    scope: '1つのHostブロックを編集します。HostやMatchのセクションを追加したり、Includeの行を変更したりしないでください。',
    search: 'ディレクティブを検索',
    hint: '値を入力するかスイッチを切り替えると、このブロックに設定されます。未指定にするには、設定を削除します。',
    unset: '未設定',
    yes: 'はい',
    no: 'いいえ',
    configured: 'このブロック内',
    available: '利用可能なディレクティブ',
    empty: '一致するディレクティブはありません。「ブロックのテキスト」でカスタムオプションを入力できます。',
    repeat: '{name}をもう1つ追加',
    remove: '{name}を削除',
    apply: '変更を適用',
    applying: '変更を確認中…',
};
