import type { HostBlock } from '@/app/hosts/types';
import { DataTable } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';
import { columns } from './columns';
import './style.scss';

export function HostTable({ blocks }: { blocks: readonly HostBlock[] }) {
    const { t } = useLocalize();
    return (
        <div className="host-table">
            <DataTable
                data={blocks}
                columns={columns}
                search={t('hosts.search')}
                placeholder={t('hosts.placeholder')}
                clear={t('hosts.clear')}
                empty={t('hosts.noResults')}
                of={t('hosts.of')}
            />
        </div>
    );
}
