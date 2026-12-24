import { useCallback, useEffect, useMemo, useState } from 'react';
import type { HostReport } from '@/app/hosts/types';
import { useMachine } from '@xstate/react';
import { organization } from '@/app/workspace/organize/machine';
import { readWorkspace } from '@/app/workspace/api';
import type { Workspace, Machine, Group, WorkspaceAction, WorkspaceError } from '@/app/workspace/types';

export interface OrganizationIndex {
    aliases: Map<string, Machine>;
    names: Map<string, string>;
    groups: Map<string, Group>;
    keys: Map<string, string[]>;
    detached: number;
    group: string;
}

export interface Organization {
    workspace: Workspace | null | undefined;
    local: {
        workspace: Workspace;
        revision: string;
        onChange: (workspace: Workspace) => void;
        trackDraft: () => () => void;
    } | null;
    managing: boolean;
    manage: (open: boolean) => void;
    editing: boolean;
    index: OrganizationIndex;
    blocks: HostReport['blocks'];
    setFilter: (filter: string) => void;
    change: (action: WorkspaceAction, committed?: () => void) => void;
    saving: boolean;
    error: WorkspaceError | null;
}

export function useOrganization(report: HostReport | undefined, loading: boolean): Organization {
    const [snapshot, setSnapshot] = useState<{ report: HostReport; workspace: Workspace | null }>();
    const [managing, manage] = useState(false);
    const [drafts, setDrafts] = useState(0);

    const trackDraft = useCallback(() => {
        setDrafts((count) => count + 1);

        return () => setDrafts((count) => count - 1);
    }, []);

    const [filter, setFilter] = useState('');
    const [state, send] = useMachine(organization);
    const saving = state.matches('saving');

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

    const group =
        filter === 'ungrouped' || workspace?.groups.some((item) => item.id === filter && item.hosts !== false)
            ? filter
            : '';

    const index = useMemo(() => {
        const aliases = new Map<string, Machine>();

        const names = new Map(
            workspace?.groups.filter((item) => item.hosts !== false).map((item) => [item.id, item.name]),
        );

        const groups = new Map(workspace?.groups.map((item) => [item.id, item]));
        const keys = new Map(workspace?.keys?.map((item) => [item.path, item.groups]));
        let detached = 0;

        for (const machine of workspace?.machines ?? []) {
            if (!machine.attached) {
                detached++;
                continue;
            }

            if (
                group &&
                !(group === 'ungrouped' ? !machine.groups.some((id) => names.has(id)) : machine.groups.includes(group))
            )
                continue;

            aliases.set(machine.alias, machine);
        }

        return { aliases, names, groups, keys, detached, group: workspace ? group : '' };
    }, [workspace, group]);

    const blocks = report?.blocks ?? [];

    const local =
        workspace && report
            ? {
                  workspace,
                  revision: report.revision,
                  trackDraft,
                  onChange: (next: Workspace) =>
                      setSnapshot((current) => (current?.report === report ? { report, workspace: next } : current)),
              }
            : null;

    function change(action: WorkspaceAction, committed?: () => void) {
        if (!report || saving) return;

        send({
            type: 'save',
            revision: report.revision,
            action,
            committed: (next) => {
                setSnapshot((current) => (current?.report === report ? { report, workspace: next } : current));
                committed?.();
            },
        });
    }

    return {
        workspace,
        local,
        managing,
        manage,
        editing: managing || drafts > 0,
        index,
        blocks,
        setFilter,
        change,
        saving,
        error: state.context.error,
    };
}
