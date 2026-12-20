import { useEffect, useMemo, useState } from 'react';
import type { HostReport } from '@/app/hosts/types';
import { readWorkspace } from '@/app/workspace/api';
import type { Workspace, Machine } from '@/app/workspace/types';

export function useOrganization(report: HostReport | undefined, loading: boolean) {
    const [snapshot, setSnapshot] = useState<{ report: HostReport; workspace: Workspace | null }>();
    const [selection, select] = useState<string | null>();
    const [filter, setFilter] = useState('');

    useEffect(() => {
        if (loading || !report || report.diagnostics.length || !['ready', 'empty', 'missing'].includes(report.status))
            return;

        let active = true;

        void readWorkspace(report.revision).then((workspace) => {
            if (active) setSnapshot({ report, workspace });
        });

        return () => {
            active = false;
        };
    }, [report, loading]);

    const workspace = snapshot?.report === report ? snapshot?.workspace : undefined;
    const group = filter === 'ungrouped' || workspace?.groups.some((item) => item.id === filter) ? filter : '';

    const index = useMemo(() => {
        const aliases = new Map<string, Machine>();
        const names = new Map(workspace?.groups.map((item) => [item.id, item.name]));
        let detached = 0;

        for (const machine of workspace?.machines ?? []) {
            if (!machine.attached) {
                detached++;
                continue;
            }

            if (group && !(group === 'ungrouped' ? machine.groups.length === 0 : machine.groups.includes(group)))
                continue;

            aliases.set(machine.alias, machine);
        }

        return { aliases, names, detached, group: workspace ? group : '', select };
    }, [workspace, group]);

    const blocks = useMemo(() => {
        const all = report?.blocks ?? [];

        if (!index.group) return all;

        return all.filter((block) => block.kind === 'host' && block.aliases.some((alias) => index.aliases.has(alias)));
    }, [report, index]);

    const editor =
        workspace && report && selection !== undefined
            ? {
                  workspace,
                  revision: report.revision,
                  machine: workspace.machines.find((item) => item.id === selection) ?? null,
                  onClose: () => select(undefined),
                  onChange: (next: Workspace) => setSnapshot({ report, workspace: next }),
              }
            : null;

    return { workspace, editor, index, blocks, setFilter };
}

export type OrganizationIndex = ReturnType<typeof useOrganization>['index'];
