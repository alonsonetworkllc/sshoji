import type { ColumnDef } from '@tanstack/react-table';
import { FileKey, KeyRound, TriangleAlert } from 'lucide-react';
import type { KeyEntry } from '@/app/keys/types';
import type { dataTableFeatures } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';

function searchText(entry: KeyEntry) {
    let text = [entry.path, entry.algorithm, entry.fingerprint].join(' ');

    for (const link of entry.links) text += '\n' + link.alias + '\n' + link.declared;

    return text;
}

export const columns: ColumnDef<typeof dataTableFeatures, KeyEntry>[] = [
    {
        id: 'path',
        accessorFn: searchText,
        enableGlobalFilter: true,
        cell: function KeyRow({ row: { original: entry } }) {
            const { t } = useLocalize();
            const Glyph = entry.kind === 'private' ? KeyRound : FileKey;
            const warning = entry.status !== 'available' && entry.status !== 'locked';

            return (
                <>
                    <Glyph aria-hidden="true" />
                    <span>
                        <strong title={entry.path}>{entry.path.split(/[/\\]/).pop() || entry.path}</strong>
                        <small>
                            {t(`keys.${entry.kind}`)} · {t(`keys.${entry.status}`)}
                        </small>
                    </span>
                    {warning && <TriangleAlert aria-hidden="true" />}
                </>
            );
        },
    },
];
