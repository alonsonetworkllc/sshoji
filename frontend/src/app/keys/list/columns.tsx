import type { ColumnDef } from '@tanstack/react-table';
import { FileKey, LockKeyhole, TriangleAlert } from 'lucide-react';
import { Hint } from '@/components/ui/tooltip/hint';
import type { KeyEntry } from '@/app/keys/types';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import type { Group, KeyMetadata } from '@/app/workspace/types';
import type { dataTableFeatures } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';
import './reason.scss';

function searchText(entry: KeyEntry) {
    let text = [entry.path, entry.algorithm, entry.fingerprint].join(' ');

    for (const link of entry.links) text += '\n' + link.alias + '\n' + link.declared;

    return text;
}

export function keyColumns(
    metadataByPath: Map<string, KeyMetadata>,
    availableGroups: Group[],
    activeGroup: string | undefined,
): ColumnDef<typeof dataTableFeatures, KeyEntry>[] {
    return [
        {
            id: 'path',
            accessorFn: searchText,
            enableGlobalFilter: true,
            cell: function KeyRow({ row: { original: entry } }) {
                const { t } = useLocalize();
                const Glyph = entry.kind === 'private' ? LockKeyhole : FileKey;
                const warning = entry.status !== 'available' && entry.status !== 'locked';
                const metadata = metadataByPath.get(entry.path);

                const groups = activeGroup
                    ? []
                    : availableGroups.filter((group) => metadata?.groups.includes(group.id));

                return (
                    <>
                        <span className={`group-icon ${metadata?.color || 'default'}`}>
                            {metadata?.icon ? <MachineIcon name={metadata.icon} /> : <Glyph aria-hidden="true" />}
                        </span>
                        <span>
                            <Hint text={entry.path}>
                                <strong>{entry.path.split(/[/\\]/).pop() || entry.path}</strong>
                            </Hint>
                            <small>
                                {t(`keys.${entry.kind}`)} · {t(`keys.${entry.status}`)}
                            </small>
                        </span>
                        {groups.map((group) => (
                            <Hint key={group.id} text={group.name}>
                                <span className={`group-icon ${group.color ?? ''}`}>
                                    <MachineIcon name={group.icon || 'folder'} />
                                </span>
                            </Hint>
                        ))}
                        {warning && entry.reason && (
                            <Hint text={t(`keys.reason.${entry.reason}`)}>
                                <span className="key-warning">
                                    <TriangleAlert aria-hidden="true" />
                                </span>
                            </Hint>
                        )}
                        {warning && !entry.reason && <TriangleAlert aria-hidden="true" />}
                    </>
                );
            },
        },
    ];
}
