import type { ColumnDef } from '@tanstack/react-table';
import { Asterisk, Server, StickyNote, LockKeyhole } from 'lucide-react';
import type { HostRow } from './components/scope';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import type { dataTableFeatures } from '@/components/templates/data-table/data-table';

function searchText({ block, aliases, organization, identities }: HostRow) {
    let text = aliases.join(' ');

    for (const alias of aliases) {
        const machine = organization.aliases.get(alias);

        if (!machine) continue;

        if (machine.description) text += `\n${machine.description}`;

        for (const id of machine.groups) text += `\n${organization.names.get(id)}`;

        for (const note of machine.annotations) text += `\n${note.text}`;
    }

    for (const setting of block.settings) text += `\n${setting.value}`;

    for (const mapping of identities ?? []) text += `\n${mapping.key.path}`;

    return text;
}

export const columns: ColumnDef<typeof dataTableFeatures, HostRow>[] = [
    {
        id: 'host',
        accessorFn: searchText,
        enableGlobalFilter: true,
        cell: ({ row }) => {
            const { block, aliases, organization, name } = row.original;
            const machine = organization.aliases.get(aliases[0]);
            const Glyph = /[*?]|(?:^| )!/.test(name) ? Asterisk : Server;
            const destination = block.settings.find((setting) => setting.name === 'HostName')?.value;
            const subtitle = destination || machine?.description || `${block.file}:${block.line}`;

            return (
                <>
                    {machine?.icon ? <MachineIcon name={machine.icon} /> : <Glyph aria-hidden="true" />}
                    <span>
                        <strong title={name}>{name}</strong>
                        <small title={subtitle}>{subtitle}</small>
                    </span>
                    {block.readOnly && <LockKeyhole aria-hidden="true" />}
                    {!!machine?.annotations.length && <StickyNote aria-hidden="true" />}
                </>
            );
        },
    },
];
