import { useMemo } from 'react';
import type { useHostList } from '../use-host-list';
import { Inspector } from './inspector';
import type { HostBlock } from '@/app/hosts/types';
import { DataTable } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';
import { columns } from '../columns';
import type { OrganizationIndex } from '../use-organization';
import type { KeyMappings } from '@/app/workspace/overview/use-workspace';
import { Scope, type HostRow } from './scope';
import '../style.scss';

interface Props {
    blocks: readonly HostBlock[];
    hosts: ReturnType<typeof useHostList>;
    loading: boolean;
    organization: OrganizationIndex;
    mappings?: KeyMappings;
}

export function HostTable({ blocks, hosts, loading, organization, mappings }: Props) {
    const { report, session, reset } = hosts;
    const selected = session?.row;
    const { t } = useLocalize();

    const rows = useMemo(() => {
        const visible: HostRow[] = [];

        const occurrences = new Map<string, number>();

        for (const block of blocks) {
            const aliases = organization.group
                ? block.aliases.filter((alias) => organization.aliases.has(alias))
                : block.aliases;

            if (organization.group && (block.kind !== 'host' || !aliases.length)) continue;

            const name = aliases.join(' ') || t(block.kind === 'match' ? 'hosts.match' : 'hosts.global');
            const source = JSON.stringify([block.file, block.kind, block.aliases]);
            const occurrence = occurrences.get(source) ?? 0;

            occurrences.set(source, occurrence + 1);

            const id = `${source}:${occurrence}`;
            let identities = mappings?.get(block);

            if (organization.group)
                identities = identities?.filter(
                    ({ link }) => link.origin === 'explicit' || organization.aliases.has(link.alias),
                );

            visible.push({ id, name, aliases, block, organization, identities });
        }

        return visible;
    }, [blocks, organization, mappings, t]);

    return (
        <DataTable<HostRow>
            data={rows}
            columns={columns}
            search={t('hosts.search')}
            placeholder={t('hosts.placeholder')}
            clear={t('hosts.clear')}
            empty={t('hosts.noResults')}
            of={t('hosts.of')}
            identify={(row) => row.id}
            describe={({ block }) => `${block.file}:${block.line}`}
            name={(row) => row.name}
            editingId={selected != null ? rows.find((row) => row.block === blocks[selected])?.id : undefined}
            detail={(row) =>
                row.block.readOnly || !report || loading ? (
                    <Scope {...row} loading={loading} />
                ) : (
                    <Inspector key={`${report.revision}:${reset}`} row={row} report={report} hosts={hosts} />
                )
            }
        />
    );
}
