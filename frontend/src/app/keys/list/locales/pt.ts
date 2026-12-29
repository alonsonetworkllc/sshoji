import { apple } from '@/core/platform';
import type { en } from './en';

const trash = apple ? 'o Lixo' : 'a Lixeira';
const inTrash = apple ? 'no Lixo' : 'na Lixeira';
const fromTrash = apple ? 'do Lixo' : 'da Lixeira';

export const pt: typeof en = {
    algorithmInfo: 'Sobre o algoritmo e o formato selecionados',
    assignTitle: 'Atribuir chave a hosts',
    searchHosts: 'Buscar hosts',
    noHosts: 'Nenhum host qualificado encontrado.',
    review: 'Revisar alterações',
    interrupted: 'Os hosts restantes mudaram. Selecione-os de novo para continuar.',
    fixPermissions: 'Corrigir permissões',
    fixingPermissions: 'Corrigindo permissões…',
    fixFailed: 'Não foi possível corrigir as permissões. Recarregue e tente de novo.',
    add: {
        title: 'Adicionar chaves',
        generate: 'Gerar um par de chaves…',
        generateInfo: 'Cria uma nova chave privada e a pública correspondente em ~/.ssh.',
        import: 'Importar chaves privadas…',
        importInfo: 'Copia as chaves para ~/.ssh. Você também pode soltar arquivos nesta janela.',
        file: 'Mostrar uma chave de outro local…',
        fileInfo: 'Ela fica na lista até você encerrar o aplicativo. Nada é copiado.',
        folder: 'Adicionar uma pasta de chaves…',
        folderInfo: 'Lista as chaves da pasta sempre que você abre o sshoji. Nada é copiado.',
    },
    folders: {
        title: 'Pastas',
        add: 'Adicionar uma pasta de chaves',
        forget: 'Esquecer pasta',
        missing: 'Pasta não encontrada: {path}',
        failed: 'Não foi possível atualizar as pastas salvas. Tente de novo.',
    },
    trash: `Mover para ${trash}`,
    trashTitle: `Mover esta chave para ${trash}?`,
    trashManyTitle: `Mover {count} chaves para ${trash}?`,
    trashManyWarning: `Só estes arquivos serão movidos. Se sua única chave privada for um deles, você poderá perder o acesso. Você pode recuperá-los ${fromTrash}.`,
    trashManyFailed: `Algumas destas chaves podem já estar ${inTrash}.`,
    trashStays: 'Estas chaves não serão movidas, porque há hosts que as usam:',
    trashReview: 'Verificando a chave e as atribuições…',
    trashWarning: `Só este arquivo será movido. Se for sua única chave privada, você poderá perder o acesso. Você pode recuperá-lo ${fromTrash}.`,
    trashLinked:
        'Primeiro, desvincule esta chave destes hosts. Para identidades herdadas ou padrão, altere as configurações SSH que a selecionam.',
    trashErrors: {
        busy: 'Outra alteração está sendo salva. Espere ela terminar e revise a chave de novo.',
        outside:
            'Só é possível mover arquivos de chave que estejam diretamente em ~/.ssh. Os arquivos de configuração e de acesso do SSH são protegidos.',
        assigned: 'Esta chave está atribuída a um host. Recarregue Chaves para ver as atribuições dela.',
        changed: 'A chave ou a configuração mudou. Recarregue Chaves e revise-a de novo.',
        incomplete:
            'O sshoji não conseguiu verificar todas as atribuições. Verifique os arquivos de configuração ignorados e os caminhos de identidade não resolvidos.',
        unsafe: 'Verifique o proprietário, as permissões e os links do arquivo. Só é possível mover um arquivo de chave comum que pertença a você.',
        unavailable: `Mover chaves para ${trash} está disponível apenas no macOS e no Linux.`,
        failed: `Não foi possível mover esta chave para ${trash}. Verifique seu acesso ao arquivo e à pasta dele.`,
    },
};
