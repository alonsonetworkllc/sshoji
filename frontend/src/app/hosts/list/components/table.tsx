import { useMemo } from 'react';
import type { HostBlock } from '@/app/hosts/types';
import { DataTable } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';
import { createColumns } from '@/app/hosts/list/columns';
import type { OrganizationIndex } from '@/app/hosts/list/use-organization';
import '../style.scss';

interface Props {
    blocks: readonly HostBlock[];
    onEdit: (block: HostBlock) => void;
    loading: boolean;
    organization: OrganizationIndex;
}

export function HostTable({ blocks, onEdit, loading, organization }: Props) {
    const { t } = useLocalize();
    const columns = useMemo(() => createColumns(onEdit, loading), [onEdit, loading]);
    const rows = useMemo(() => blocks.map((block) => ({ block, organization })), [blocks, organization]);

    return (
        <div className="host-table">
            <DataTable
                data={rows}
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
