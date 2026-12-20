import { useMemo } from 'react';
import type { HostBlock } from '@/app/hosts/types';
import { DataTable } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';
import { createColumns } from '@/app/hosts/list/columns';
import './style.scss';

interface Props {
    blocks: readonly HostBlock[];
    onEdit: (block: HostBlock) => void;
    loading: boolean;
}

export function HostTable({ blocks, onEdit, loading }: Props) {
    const { t } = useLocalize();
    const columns = useMemo(() => createColumns(onEdit, loading), [onEdit, loading]);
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
