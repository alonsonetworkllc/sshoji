import { useLayoutEffect, useMemo, useState } from 'react';
import type { useHostList } from '../use-host-list';
import { Inspector } from './inspector';
import { HostSymbol } from './host-symbol';
import { blockIds, isConcrete } from '@/app/hosts/rules';
import type { HostBlock } from '@/app/hosts/types';
import type { Inventory } from '@/app/keys/types';
import { Forwards } from '@/app/connections/forwards/template';
import { ItemMenu } from '@/app/workspace/groups/item-menu';
import { Organize } from '@/app/workspace/organize/template';
import { DataTable } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';
import { columns } from '../columns';
import { sortHosts } from '../sort';
import type { OrganizationIndex } from '../use-organization';
import type { KeyMappings } from '@/app/workspace/overview/use-workspace';
import { HostActions } from './host-actions';
import { Scope, type HostRow } from './scope';
import { SortMenu } from './sort-menu';
import '../style.scss';

interface Props {
    blocks: readonly HostBlock[];
    hosts: ReturnType<typeof useHostList>;
    loading: boolean;
    organization: OrganizationIndex;
    mappings?: KeyMappings;
    inventory?: Inventory | null;
    onOpenKey?: (path: string) => void;
    selectedHost?: string;
    request?: object;
    onSelect?: (id: string, passing: boolean) => void;
    onDelete: (rows: number[]) => void;
}

const deletable = ({ block }: HostRow) => !block.readOnly && isConcrete(block);

export function HostTable({
    blocks,
    hosts,
    loading,
    organization,
    mappings,
    inventory,
    onOpenKey,
    selectedHost,
    request,
    onSelect,
    onDelete,
}: Props) {
    const { report, session, reset, forwards } = hosts;
    const { settings } = hosts.settings;
    const { local, editing, saving } = hosts.organization;
    // Null while a new host is being added.
    const selected = session?.restore ? undefined : session?.row;
    const { t } = useLocalize();

    const { hostSort, sortReversed } = settings ?? { hostSort: 'config', sortReversed: false };

    const rows = useMemo(() => {
        const visible: HostRow[] = [];

        const running = new Set(
            forwards.filter(({ state }) => state === 'running').map(({ listenPort }) => listenPort),
        );

        for (const [block, id] of blockIds(blocks)) {
            const aliases = organization.group
                ? block.aliases.filter((alias) => organization.aliases.has(alias))
                : block.aliases;

            if (organization.group && (block.kind !== 'host' || !aliases.length)) continue;

            const name =
                aliases.length === 1 && aliases[0] === '*'
                    ? t('hosts.allHosts')
                    : aliases.join(' ') || t(block.kind === 'match' ? 'hosts.match' : 'hosts.global');

            let identities = mappings?.get(block);

            if (organization.group)
                identities = identities?.filter(
                    ({ link }) => link.origin === 'explicit' || organization.aliases.has(link.alias),
                );

            const machines = aliases.flatMap((alias) => organization.aliases.get(alias) ?? []);
            const connections = machines.flatMap((machine) => machine.lastConnected ?? []);

            visible.push({
                id,
                name,
                aliases,
                block,
                organization,
                identities,
                favorite: machines.some((machine) => machine.favorite),
                lastConnected: connections.length ? Math.max(...connections) : null,
                forwarding: machines.some((machine) =>
                    machine.forwards.some(({ listenPort }) => running.has(listenPort)),
                ),
            });
        }

        return sortHosts(visible, { hostSort, sortReversed });
    }, [blocks, organization, mappings, t, forwards, hostSort, sortReversed]);

    const busy = loading || !!session || editing || saving;

    const machineOf = ({ aliases }: HostRow) =>
        aliases.length === 1 ? organization.aliases.get(aliases[0]) : undefined;

    function remove(items: HostRow[]) {
        const targets = items.filter(deletable);

        if (!busy && targets.length) onDelete(targets.map(({ block }) => blocks.indexOf(block)));
    }

    // A details save can remove the search or group match while a note is still unsaved.
    const [pinned, setPinned] = useState<HostRow[]>();

    useLayoutEffect(() => {
        setPinned((current) => (editing ? (current ?? rows) : undefined));
    }, [editing, rows]);

    return (
        <DataTable<HostRow>
            data={pinned ?? rows}
            columns={columns}
            search={t('hosts.search')}
            placeholder={t('hosts.placeholder')}
            searchActions={<SortMenu settings={hosts.settings} />}
            empty={t('hosts.noResults')}
            of={t('hosts.of')}
            selectedLabel={t('hosts.selected')}
            identify={(row) => row.id}
            describe={({ block, favorite, forwarding }) =>
                [`${block.file}:${block.line}`, favorite && t('hosts.favorite'), forwarding && t('forwards.running')]
                    .filter(Boolean)
                    .join(', ')
            }
            name={(row) => row.name}
            editingId={selected != null ? rows.find((row) => row.block === report?.blocks[selected])?.id : undefined}
            selectedId={selectedHost}
            request={request}
            onSelect={onSelect}
            onDelete={remove}
            locked={editing || selected === null}
            detailOverrideLabel={t('editor.create')}
            detailOverride={
                selected === null && report ? (
                    <Inspector
                        report={report}
                        hosts={hosts}
                        organization={organization}
                        inventory={inventory ?? undefined}
                        onOpenKey={onOpenKey}
                    />
                ) : undefined
            }
            wrapRow={(row, button, items) => {
                const workspace = hosts.organization.workspace;
                const machine = machineOf(row);
                const many = items.length > 1;

                const selection = () =>
                    items.map((item) => {
                        const machine = machineOf(item);

                        return {
                            id: machine?.id ?? '',
                            copy: item.aliases.join(' ') || undefined,
                            icon: machine?.icon ?? '',
                            groups: machine?.groups ?? [],
                            removable: deletable(item),
                        };
                    });

                return (
                    <ItemMenu
                        kind="host"
                        alias={row.aliases.join(' ')}
                        id={machine?.id ?? ''}
                        icon={machine?.icon ?? ''}
                        groups={machine?.groups ?? []}
                        selection={many ? selection : undefined}
                        workspace={workspace}
                        onChange={(action) => hosts.organization.change(action)}
                        onConnect={hosts.connect}
                        activeGroup={organization.group}
                        disabled={busy}
                        onDelete={many || deletable(row) ? () => remove(items) : undefined}
                    >
                        {button}
                    </ItemMenu>
                );
            }}
            detail={(row) => {
                const machines = row.aliases.flatMap((alias) => {
                    const machine =
                        organization.aliases.get(alias) ??
                        local?.workspace.machines.find((item) => item.attached && item.alias === alias);

                    return machine ? [machine] : [];
                });

                const symbol = machines.length ? (
                    <HostSymbol machines={machines} organization={hosts.organization} disabled={busy} />
                ) : undefined;

                const actions = report && (
                    <HostActions
                        report={report}
                        block={row.block}
                        machine={row.aliases.length === 1 ? machines[0] : undefined}
                        hosts={hosts}
                        keys={inventory?.keys}
                        disabled={loading || !!session || editing}
                    />
                );

                return (
                    <>
                        {row.block.readOnly || !report || loading ? (
                            <Scope {...row} symbol={symbol} loading={loading} onOpenKey={onOpenKey} actions={actions} />
                        ) : (
                            <Inspector
                                key={`${report.revision}:${reset}`}
                                row={row}
                                symbol={symbol}
                                report={report}
                                hosts={hosts}
                                inventory={inventory ?? undefined}
                                onOpenKey={onOpenKey}
                                actions={actions}
                            />
                        )}
                        {local &&
                            machines.map((machine) => (
                                <Forwards
                                    key={machine.id}
                                    {...local}
                                    machine={machine}
                                    statuses={forwards}
                                    showAlias={row.block.aliases.length > 1}
                                    disabled={loading || !!session || saving}
                                />
                            ))}
                        {local &&
                            machines.map((machine) => {
                                return (
                                    <Organize
                                        key={machine.id}
                                        {...local}
                                        machine={machine}
                                        showAlias={row.block.aliases.length > 1}
                                        disabled={loading || !!session || saving}
                                    />
                                );
                            })}
                    </>
                );
            }}
        />
    );
}
