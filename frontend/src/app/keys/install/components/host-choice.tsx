import { Server } from 'lucide-react';
import { isConcrete } from '@/app/hosts/rules';
import type { HostReport } from '@/app/hosts/types';
import { GroupedPicker } from '@/app/workspace/groups/grouped-picker';
import { groupsFor } from '@/app/workspace/rules';
import type { Workspace } from '@/app/workspace/types';
import { useLocalize } from '@/core/providers';

interface Props {
    path: string;
    report: HostReport;
    workspace: Workspace | null | undefined;
    close: () => void;
    choose: (row: number) => void;
}

export function HostChoice({ path, report, workspace, close, choose }: Props) {
    const { t } = useLocalize();

    const memberships = new Map(
        workspace?.machines.filter((machine) => machine.attached).map((machine) => [machine.alias, machine.groups]),
    );

    const items = report.blocks.flatMap((block, row) => {
        if (!isConcrete(block) || block.readOnly) return [];

        const [alias] = block.aliases;

        return {
            id: String(row),
            label: alias,
            detail: `${block.file}:${block.line}`,
            icon: <Server />,
            groups: memberships.get(alias) ?? [],
        };
    });

    return (
        <GroupedPicker
            title={t('keyInstall.chooseHost')}
            subtitle={path}
            searchLabel={t('keyList.searchHosts')}
            empty={t('keyList.noHosts')}
            items={items}
            groups={groupsFor('host', workspace?.groups)}
            onSelect={(id) => choose(Number(id))}
            close={close}
        />
    );
}
