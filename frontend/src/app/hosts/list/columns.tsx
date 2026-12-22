import type { ColumnDef } from '@tanstack/react-table';
import { Asterisk, Folder, Server, StickyNote, LockKeyhole } from 'lucide-react';
import type { HostRow } from './components/scope';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import { Hint } from '@/components/ui/tooltip/hint';
import type { dataTableFeatures } from '@/components/templates/data-table/data-table';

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

export const columns: ColumnDef<typeof dataTableFeatures, HostRow>[] = [
    {
        id: 'host',
        accessorFn: searchText,
        enableGlobalFilter: true,
        cell: ({ row }) => {
            const { block, aliases, organization, name } = row.original;
            const machine = organization.aliases.get(aliases[0]);
            const Glyph = aliases.some((alias) => /[*?]|^!/.test(alias)) ? Asterisk : Server;
            const destination = block.settings.find((setting) => setting.name === 'HostName')?.value;
            const subtitle = destination || machine?.description || `${block.file}:${block.line}`;

            return (
                <>
                    <span className={`group-icon ${machine?.color || 'default'}`}>
                        {machine?.icon ? <MachineIcon name={machine.icon} /> : <Glyph aria-hidden="true" />}
                    </span>
                    <span>
                        <Hint text={name}>
                            <strong>{name}</strong>
                        </Hint>
                        <Hint text={subtitle}>
                            <small>{subtitle}</small>
                        </Hint>
                    </span>
                    {!organization.group &&
                        machine?.groups.map((id) => {
                            const group = organization.groups.get(id);

                            if (!group || group.hosts === false) return null;

                            return (
                                <Hint key={id} text={group.name}>
                                    <span className={`group-icon ${group.color ?? ''}`}>
                                        {group.icon ? <MachineIcon name={group.icon} /> : <Folder aria-hidden="true" />}
                                    </span>
                                </Hint>
                            );
                        })}
                    {block.readOnly && <LockKeyhole aria-hidden="true" />}
                    {!!machine?.annotations.length && <StickyNote aria-hidden="true" />}
                </>
            );
        },
    },
];
