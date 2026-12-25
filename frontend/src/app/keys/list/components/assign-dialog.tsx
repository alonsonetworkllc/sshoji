import { Server } from 'lucide-react';
import { useState } from 'react';
import type { HostReport } from '@/app/hosts/types';
import { GroupedPicker } from '@/app/workspace/groups/grouped-picker';
import { groupsFor, toggled } from '@/app/workspace/rules';
import type { Workspace } from '@/app/workspace/types';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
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
    const [selected, setSelected] = useState<string[]>([]);

    const memberships = new Map(
        workspace?.machines.filter((machine) => machine.attached).map((machine) => [machine.alias, machine.groups]),
    );

    const items = rows.map((row) => {
        const { aliases, file, line } = report.blocks[row];

        return {
            id: String(row),
            label: aliases.join(' '),
            detail: `${file}:${line}`,
            icon: <Server />,
            groups: aliases.flatMap((alias) => memberships.get(alias) ?? []),
        };
    });

    return (
        <GroupedPicker
            title={t('keyList.assignTitle')}
            subtitle={path}
            searchLabel={t('keyList.searchHosts')}
            empty={t('keyList.noHosts')}
            items={items}
            groups={groupsFor('host', workspace?.groups)}
            selected={selected}
            onSelect={(id) => setSelected(toggled(selected, id))}
            close={close}
            action={
                <ShortcutButton
                    shortcut="save"
                    type="button"
                    className="primary"
                    disabled={!selected.length}
                    onClick={() => assign(selected.map(Number))}
                >
                    {t('keyList.review')}
                </ShortcutButton>
            }
        />
    );
}
