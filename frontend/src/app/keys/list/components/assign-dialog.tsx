import { useState } from 'react';
import { Server } from 'lucide-react';
import { PickerChoice } from '@/components/templates/picker-dialog/choice';
import type { HostReport } from '@/app/hosts/types';
import { GroupedChoices } from '@/app/workspace/groups/choices';
import type { Workspace } from '@/app/workspace/types';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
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
                    <ShortcutButton
                        shortcut="save"
                        type="button"
                        className="primary"
                        disabled={!selected.length}
                        onClick={() => assign(selected)}
                    >
                        {t('keyList.review')}
                    </ShortcutButton>
                </>
            }
        >
            <GroupedChoices
                items={visible}
                groups={(workspace?.groups ?? []).filter((group) => group.hosts !== false)}
                belongs={belongs}
            >
                {choice}
            </GroupedChoices>
            {!visible.length && <p>{t('keyList.noHosts')}</p>}
        </PickerDialog>
    );
}
