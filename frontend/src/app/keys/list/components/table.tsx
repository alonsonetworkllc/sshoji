import { columns } from '../columns';
import type { KeyEntry } from '@/app/keys/types';
import { DataTable } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';
import { type MappingActions } from './mappings';
import { KeyDetails } from './key-details';

export function KeyTable({ entries, report, edit }: MappingActions & { entries: KeyEntry[] }) {
    const { t } = useLocalize();

    return (
        <DataTable<KeyEntry>
            data={entries}
            columns={columns}
            search={t('keys.search')}
            placeholder={t('keys.placeholder')}
            clear={t('hosts.clear')}
            empty={t('keys.empty')}
            of={t('hosts.of')}
            identify={(entry) => `${entry.status === 'unresolved'}:${entry.path}`}
            name={(entry) => entry.path}
            detail={(entry) => <KeyDetails entry={entry} report={report} edit={edit} />}
        />
    );
}
