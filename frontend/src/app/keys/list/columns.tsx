import type { ColumnDef } from '@tanstack/react-table';
import { TriangleAlert } from 'lucide-react';
import { Hint } from '@/components/ui/tooltip/hint';
import { keyGlyph } from '@/app/keys/rules';
import type { KeyEntry } from '@/app/keys/types';
import { ItemRow } from '@/app/workspace/groups/item-row';
import type { Group, KeyMetadata } from '@/app/workspace/types';
import type { dataTableFeatures } from '@/components/templates/data-table/data-table';
import { baseName } from '@/core/path';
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
                const warning = entry.status !== 'available' && entry.status !== 'locked';
                const metadata = metadataByPath.get(entry.path);

                const groups = activeGroup
                    ? []
                    : availableGroups.filter((group) => metadata?.groups.includes(group.id));

                return (
                    <ItemRow
                        icon={metadata?.icon}
                        color={metadata?.color}
                        fallback={keyGlyph(entry.kind)}
                        name={baseName(entry.path)}
                        hint={t('keys.fileAt', { path: entry.path })}
                        subtitle={`${t(`keys.${entry.kind}`)} · ${t(`keys.${entry.status}`)}`}
                        groups={groups}
                    >
                        {warning && entry.reason && (
                            <Hint text={t(`keys.reason.${entry.reason}`)}>
                                <span className="key-warning">
                                    <TriangleAlert aria-hidden="true" />
                                </span>
                            </Hint>
                        )}
                        {warning && !entry.reason && <TriangleAlert aria-hidden="true" />}
                    </ItemRow>
                );
            },
        },
    ];
}
