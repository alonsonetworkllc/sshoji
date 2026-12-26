import { useMemo, useState } from 'react';
import { attempt } from '@logosdx/utils';
import { previewTrashKeys } from '@/app/keys/api';
import { isPattern } from '@/app/hosts/rules';
import { filteredFolder, inFolder, installable, keyId, literalIdentity, trashable, usable } from '@/app/keys/rules';
import { AssignDialog } from './assign-dialog';
import { TrashDialog, type TrashRequest } from './trash-dialog';
import { InstallKey } from '@/app/keys/install/template';
import { keyColumns } from '../columns';
import type { Organization } from '@/app/hosts/list/use-organization';
import type { KeyEntry } from '@/app/keys/types';
import { ItemMenu } from '@/app/workspace/groups/item-menu';
import { groupsFor, inGroup } from '@/app/workspace/rules';
import { DataTable } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';
import { type MappingActions } from './mappings';
import { KeyDetails } from './key-details';

interface Props extends Omit<MappingActions, 'assign'> {
    assign: (rows: number[], path: string) => void;
    entries: KeyEntry[];
    refreshKeys: () => void;
    disabled: boolean;
    selectedKey?: string;
    request?: object;
    onSelect?: (id: string, passing: boolean) => void;
    organization?: Organization;
    activeGroup?: string;
}

export function KeyTable({
    entries,
    report,
    edit,
    assign,
    onOpenHost,
    refreshKeys,
    disabled,
    selectedKey,
    request,
    onSelect,
    organization,
    activeGroup,
}: Props) {
    const { t } = useLocalize();
    const workspace = organization?.workspace;
    const [target, setTarget] = useState<KeyEntry>();
    const [installing, setInstalling] = useState<string>();
    const [trash, setTrash] = useState<TrashRequest>();

    const hosts = useMemo(
        () =>
            report?.blocks.flatMap((block, row) => {
                const assignable = block.kind === 'host' && !block.readOnly && !block.aliases.some(isPattern);

                return assignable ? [row] : [];
            }) ?? [],
        [report],
    );

    function canAssign(entry: KeyEntry) {
        return (
            usable(entry) &&
            literalIdentity(entry.path) &&
            hosts.some((row) => !entry.links.some((link) => link.row === row && link.origin === 'explicit'))
        );
    }

    const busy = disabled || !!organization?.saving;

    function reviewTrash(items: KeyEntry[]) {
        const chosen = items.filter(trashable);

        if (!report || busy || !chosen.length) return;

        const entries = chosen.filter(({ links }) => !links.length);
        const preview = entries.length ? attempt(() => previewTrashKeys(entries, report.revision)) : undefined;

        setTrash({ entries, linked: chosen.filter(({ links }) => links.length), preview });
    }

    const metadata = useMemo(() => new Map(workspace?.keys?.map((item) => [item.path, item])), [workspace?.keys]);
    const groups = useMemo(() => groupsFor('key', workspace?.groups), [workspace?.groups]);
    const groupIds = useMemo(() => new Set(groups.map((group) => group.id)), [groups]);

    const folder = filteredFolder(activeGroup);

    const visible = useMemo(() => {
        if (folder !== undefined) return entries.filter((entry) => inFolder(folder, entry.path));

        if (!activeGroup || !workspace) return entries;

        return entries.filter((entry) => inGroup(activeGroup, metadata.get(entry.path)?.groups ?? [], groupIds));
    }, [activeGroup, entries, folder, groupIds, metadata, workspace]);

    const group = folder === undefined ? activeGroup : undefined;
    const columns = useMemo(() => keyColumns(metadata, groups, group), [metadata, groups, group]);

    return (
        <>
            <DataTable<KeyEntry>
                data={visible}
                columns={columns}
                search={t('keys.search')}
                placeholder={t('keys.placeholder')}
                empty={t('keys.empty')}
                of={t('hosts.of')}
                selectedLabel={t('keys.selected')}
                identify={keyId}
                selectedId={selectedKey}
                request={request}
                onSelect={onSelect}
                onDelete={reviewTrash}
                name={(entry) => entry.path}
                describe={(entry) => (entry.reason ? t(`keys.reason.${entry.reason}`) : '')}
                wrapRow={(entry, button, items) => {
                    const details = metadata.get(entry.path);
                    const many = items.length > 1;

                    const selection = () =>
                        items.map((item) => ({
                            id: item.path,
                            copy: item.path,
                            icon: metadata.get(item.path)?.icon ?? '',
                            groups: metadata.get(item.path)?.groups ?? [],
                            removable: !!report && trashable(item),
                        }));

                    return (
                        <ItemMenu
                            kind="key"
                            disabled={busy}
                            selection={many ? selection : undefined}
                            fingerprint={entry.fingerprint}
                            onAssign={canAssign(entry) ? () => setTarget(entry) : undefined}
                            onInstall={report && installable(entry) ? () => setInstalling(entry.path) : undefined}
                            onTrash={report && (many || trashable(entry)) ? () => reviewTrash(items) : undefined}
                            id={entry.path}
                            icon={details?.icon ?? ''}
                            groups={details?.groups ?? []}
                            activeGroup={activeGroup === 'ungrouped' ? undefined : activeGroup}
                            workspace={workspace}
                            onChange={(action) => organization?.change(action)}
                        >
                            {button}
                        </ItemMenu>
                    );
                }}
                detail={(entry) => (
                    <KeyDetails
                        key={entry.path}
                        entry={entry}
                        metadata={metadata.get(entry.path)}
                        organization={organization}
                        report={report}
                        edit={edit}
                        assign={canAssign(entry) ? () => setTarget(entry) : undefined}
                        install={report && installable(entry) ? () => setInstalling(entry.path) : undefined}
                        onOpenHost={onOpenHost}
                        refreshKeys={refreshKeys}
                        disabled={disabled}
                    />
                )}
            />
            {target && report && entries.includes(target) && (
                <AssignDialog
                    path={target.path}
                    report={report}
                    workspace={workspace}
                    rows={hosts.filter(
                        (row) => !target.links.some((link) => link.row === row && link.origin === 'explicit'),
                    )}
                    close={() => setTarget(undefined)}
                    assign={(rows) => {
                        setTarget(undefined);
                        assign(rows, target.path);
                    }}
                />
            )}
            {installing && report && (
                <InstallKey
                    report={report}
                    keys={entries}
                    workspace={workspace}
                    path={installing}
                    close={() => setInstalling(undefined)}
                />
            )}
            {trash && <TrashDialog request={trash} close={() => setTrash(undefined)} refresh={refreshKeys} />}
        </>
    );
}
