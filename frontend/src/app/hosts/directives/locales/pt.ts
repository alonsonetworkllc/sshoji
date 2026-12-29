import type { en } from '@/app/hosts/directives/locales/en';
import { help } from './help-pt';

export const pt: typeof en = {
    help,
    title: 'Todas as diretivas',
    warning:
        'As alterações afetam todos os hosts que correspondem a este bloco. O sshoji nunca executa os comandos destas configurações, mas o SSH pode executá-los quando você se conecta.',
    fields: 'Campos',
    source: 'Texto do bloco',
    block: 'Bloco Host',
    scope: 'Edite um único bloco Host. Não adicione seções Host ou Match nem altere linhas Include.',
    search: 'Buscar diretivas',
    hint: 'Digite um valor ou use o botão liga/desliga para definir a opção neste bloco. Remova-a para deixá-la sem definição.',
    unset: 'Não definido',
    yes: 'Sim',
    no: 'Não',
    configured: 'Neste bloco',
    available: 'Diretivas disponíveis',
    empty: 'Nenhuma diretiva encontrada. Você pode digitar opções personalizadas em Texto do bloco.',
    repeat: 'Repetir {name}',
    remove: 'Remover {name}',
    apply: 'Aplicar alterações',
    applying: 'Verificando alterações…',
};
