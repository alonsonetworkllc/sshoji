import { useState } from 'react';
import { Folder, FolderOpen, Server } from 'lucide-react';
import { PickerChoice } from '@/components/templates/picker-dialog/choice';
import type { HostReport } from '@/app/hosts/types';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import type { Workspace } from '@/app/workspace/types';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
import { useLocalize } from '@/core/providers';

interface Props {
    path: string;
    report: HostReport;
    rows: number[];
    workspace: Workspace | null | undefined;
    close: () => void;
    assign: (rows: number[]) => void;
}

export function AssignDialog({ path, report, rows, workspace, close, assign }: Props) {
    const { t } = useLocalize();
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState<number[]>([]);
    const search = query.trim().toLocaleLowerCase();

    const visible = rows.filter((row) => {
        const block = report.blocks[row];

        return block && `${block.aliases.join(' ')} ${block.file}`.toLocaleLowerCase().includes(search);
    });

    const memberships = new Map(
        workspace?.machines.filter((machine) => machine.attached).map((machine) => [machine.alias, machine.groups]),
    );

    const belongs = (row: number, group: string) =>
        !!report.blocks[row]?.aliases.some((alias) => memberships.get(alias)?.includes(group));

    // A host can belong to several groups. Repeat it in each one.
    const sections = (workspace?.groups ?? [])
        .filter((group) => group.hosts !== false)
        .map((group) => ({ group, rows: visible.filter((row) => belongs(row, group.id)) }))
        .filter((section) => section.rows.length);

    const ungrouped = visible.filter((row) => !sections.some((section) => section.rows.includes(row)));

    function choice(row: number) {
        const block = report.blocks[row];

        if (!block) return null;

        return (
            <PickerChoice
                key={row}
                value={row}
                selected={selected}
                onChange={setSelected}
                icon={<Server />}
                label={block.aliases.join(' ')}
                detail={`${block.file}:${block.line}`}
            />
        );
    }

    return (
        <PickerDialog
            title={t('keyList.assignTitle')}
            subtitle={path}
            searchLabel={t('keyList.searchHosts')}
            query={query}
            onQueryChange={setQuery}
            close={close}
            actions={
                <>
                    <small role="status">
                        {t('keyList.selected')}: {selected.length}
                    </small>
                    <button type="button" onClick={close}>
                        {t('keyList.cancel')}
                    </button>
                    <button
                        type="button"
                        className="primary"
                        disabled={!selected.length}
                        onClick={() => assign(selected)}
                    >
                        {t('keyList.review')}
                    </button>
                </>
            }
        >
            {sections.map(({ group, rows: members }) => (
                <section key={group.id} role="group" aria-label={group.name}>
                    <h3>
                        <span className={`group-icon ${group.color ?? ''}`}>
                            {group.icon ? <MachineIcon name={group.icon} /> : <Folder aria-hidden="true" />}
                        </span>
                        {group.name}
                    </h3>
                    {members.map(choice)}
                </section>
            ))}
            {sections.length > 0 && ungrouped.length > 0 ? (
                <section role="group" aria-label={t('hosts.ungrouped')}>
                    <h3>
                        <span className="group-icon">
                            <FolderOpen aria-hidden="true" />
                        </span>
                        {t('hosts.ungrouped')}
                    </h3>
                    {ungrouped.map(choice)}
                </section>
            ) : (
                ungrouped.map(choice)
            )}
            {!visible.length && <p>{t('keyList.noHosts')}</p>}
        </PickerDialog>
    );
}
