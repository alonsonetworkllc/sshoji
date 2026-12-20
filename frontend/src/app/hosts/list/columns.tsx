import type { ColumnDef } from '@tanstack/react-table';
import { Scope, type HostRow } from '@/app/hosts/list/components/scope';
import { Declarations } from '@/app/hosts/list/components/declarations';
import type { OrganizationIndex } from '@/app/hosts/list/use-organization';
import type { HostBlock } from '@/app/hosts/types';
import type { dataTableFeatures } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';

function searchText(block: HostBlock, organization: OrganizationIndex) {
    const aliases = organization.group
        ? block.aliases.filter((alias) => organization.aliases.has(alias))
        : block.aliases;

    let text = aliases.join(' ');

    for (const alias of aliases) {
        const machine = organization.aliases.get(alias);

        if (!machine) continue;

        if (machine.description) text += `\n${machine.description}`;

        for (const id of machine.groups) text += `\n${organization.names.get(id)}`;
    }

    for (const setting of block.settings) {
        if (setting.name !== 'Port') text += `\n${setting.value}`;
    }

    return text;
}

export function createColumns(
    onEdit: (block: HostBlock) => void,
    loading: boolean,
): ColumnDef<typeof dataTableFeatures, HostRow>[] {
    return [
        {
            id: 'host',
            accessorFn: ({ block, organization }) => searchText(block, organization),
            enableGlobalFilter: true,
            header: function HostHeader() {
                return useLocalize().t('hosts.host');
            },
            cell: ({ row }) => <Scope {...row.original} onEdit={onEdit} loading={loading} />,
        },
        {
            id: 'destination',
            header: function DestinationHeader() {
                return useLocalize().t('hosts.destination');
            },
            cell: ({ row }) => <Declarations block={row.original.block} identities={false} />,
        },
        {
            id: 'identity',
            header: function IdentityHeader() {
                return useLocalize().t('hosts.identity');
            },
            cell: ({ row }) => <Declarations block={row.original.block} identities />,
        },
    ];
}
