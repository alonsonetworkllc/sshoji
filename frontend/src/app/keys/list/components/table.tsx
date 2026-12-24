import { useMemo, useState } from 'react';
import { attempt } from '@logosdx/utils';
import { previewTrashKey } from '@/app/keys/api';
import { literalIdentity } from '@/app/keys/rules';
import { AssignDialog } from './assign-dialog';
import { TrashDialog, type TrashRequest } from './trash-dialog';
import { keyColumns } from '../columns';
import type { Organization } from '@/app/hosts/list/use-organization';
import type { KeyEntry } from '@/app/keys/types';
import { ItemMenu } from '@/app/workspace/groups/item-menu';
import { DataTable } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';
import { type MappingActions } from './mappings';
import { KeyDetails } from './key-details';

interface Props extends Omit<MappingActions, 'assign'> {
    assign: (rows: number[], path: string) => void;
    entries: KeyEntry[];
    refreshKeys: () => void;
    disabled: boolean;
    selectedPath?: string;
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
    selectedPath,
    organization,
    activeGroup,
}: Props) {
    const { t } = useLocalize();
    const workspace = organization?.workspace;
    const [target, setTarget] = useState<KeyEntry>();
    const [trash, setTrash] = useState<TrashRequest>();

    const hosts = useMemo(
        () =>
            report?.blocks.flatMap((block, row) => {
                if (block.kind !== 'host' || block.readOnly || block.aliases.some((alias) => /[*?!]/.test(alias)))
                    return [];

                return [row];
            }) ?? [],
        [report],
    );

    function canAssign(entry: KeyEntry) {
        return (
            (entry.kind === 'private' || entry.kind === 'public') &&
            (entry.status === 'available' || entry.status === 'locked') &&
            literalIdentity(entry.path) &&
            hosts.some((row) => !entry.links.some((link) => link.row === row && link.origin === 'explicit'))
        );
    }

    function reviewTrash(entry: KeyEntry) {
        if (!report) return;

        const preview = entry.links.length
            ? undefined
            : attempt(() => previewTrashKey(entry.path, report.revision, entry.fingerprint));

        setTrash({ entry, preview });
    }

    const metadata = useMemo(() => new Map(workspace?.keys?.map((item) => [item.path, item])), [workspace?.keys]);
    const groups = useMemo(() => workspace?.groups.filter((group) => group.keys !== false) ?? [], [workspace?.groups]);
    const groupIds = useMemo(() => new Set(groups.map((group) => group.id)), [groups]);

    const visible = useMemo(() => {
        if (!activeGroup || !workspace) return entries;

        return entries.filter((entry) => {
            const memberships = metadata.get(entry.path)?.groups ?? [];

            return activeGroup === 'ungrouped'
                ? !memberships.some((id) => groupIds.has(id))
                : groupIds.has(activeGroup) && memberships.includes(activeGroup);
        });
    }, [activeGroup, entries, groupIds, metadata, workspace]);

    const columns = useMemo(() => keyColumns(metadata, groups, activeGroup), [metadata, groups, activeGroup]);

    const selected =
        visible.find((entry) => entry.path === selectedPath && entry.status !== 'unresolved') ??
        visible.find((entry) => entry.path === selectedPath);

    return (
        <>
            <DataTable<KeyEntry>
                data={visible}
                columns={columns}
                search={t('keys.search')}
                placeholder={t('keys.placeholder')}
                clear={t('hosts.clear')}
                empty={t('keys.empty')}
                of={t('hosts.of')}
                selectedLabel={t('keys.selected')}
                identify={(entry) => `${entry.status === 'unresolved'}:${entry.path}`}
                selectedId={selected && `${selected.status === 'unresolved'}:${selected.path}`}
                name={(entry) => entry.path}
                describe={(entry) => (entry.reason ? t(`keys.reason.${entry.reason}`) : '')}
                wrapRow={(entry, button) => {
                    const details = metadata.get(entry.path);

                    const localKey =
                        /^~\/\.ssh\/[^/]+$/.test(entry.path) && (entry.kind === 'private' || entry.kind === 'public');

                    return (
                        <ItemMenu
                            kind="key"
                            disabled={disabled || organization?.saving}
                            fingerprint={entry.fingerprint}
                            onAssign={canAssign(entry) ? () => setTarget(entry) : undefined}
                            onTrash={report && localKey ? () => reviewTrash(entry) : undefined}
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
            {trash && <TrashDialog request={trash} close={() => setTrash(undefined)} refresh={refreshKeys} />}
        </>
    );
}
