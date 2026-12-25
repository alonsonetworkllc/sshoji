import type { ColumnDef } from '@tanstack/react-table';
import { Asterisk, Server, StickyNote, LockKeyhole } from 'lucide-react';
import type { HostRow } from './components/scope';
import { isPattern } from '@/app/hosts/rules';
import { ItemRow } from '@/app/workspace/groups/item-row';
import { groupsFor } from '@/app/workspace/rules';
import type { dataTableFeatures } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';

function searchText({ block, aliases, organization, identities }: HostRow) {
    let text = aliases.join(' ');

    for (const alias of aliases) {
        const machine = organization.aliases.get(alias);

        if (!machine) continue;

        if (machine.description) text += `\n${machine.description}`;

        for (const id of machine.groups) {
            const name = organization.names.get(id);

            if (name) text += `\n${name}`;
        }

        for (const note of machine.annotations) text += `\n${note.text}`;
    }

    for (const setting of block.settings) text += `\n${setting.value}`;

    for (const mapping of identities ?? []) text += `\n${mapping.key.path}`;

    return text;
}

function HostCell({ row }: { row: HostRow }) {
    const { t } = useLocalize();
    const { block, aliases, organization, name } = row;
    const machine = organization.aliases.get(aliases[0]);
    const location = `${block.file}:${block.line}`;
    const destination = block.settings.find((setting) => setting.name === 'HostName')?.value;

    const groups = (organization.group ? [] : (machine?.groups ?? [])).flatMap(
        (id) => organization.groups.get(id) ?? [],
    );

    return (
        <ItemRow
            icon={machine?.icon}
            color={machine?.color}
            fallback={aliases.some(isPattern) ? Asterisk : Server}
            name={name}
            hint={t('hosts.declaredAt', { name, location })}
            subtitle={destination || machine?.description || location}
            detail={destination ? t('hosts.connectsTo', { destination }) : machine?.description}
            groups={groupsFor('host', groups)}
        >
            {block.readOnly && <LockKeyhole aria-hidden="true" />}
            {!!machine?.annotations.length && <StickyNote aria-hidden="true" />}
        </ItemRow>
    );
}

export const columns: ColumnDef<typeof dataTableFeatures, HostRow>[] = [
    {
        id: 'host',
        accessorFn: searchText,
        enableGlobalFilter: true,
        cell: ({ row }) => <HostCell row={row.original} />,
    },
];
