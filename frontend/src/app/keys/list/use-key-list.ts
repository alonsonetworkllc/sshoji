import { attempt } from '@logosdx/utils';
import { useCallback, useState, type ReactNode } from 'react';
import { editorSession } from '@/app/hosts/list/session';
import type { EditorSession, HostBlock, HostReport, SaveResult } from '@/app/hosts/types';
import type { Inventory } from '@/app/keys/types';
import type { Organization } from '@/app/hosts/list/use-organization';

export interface KeyListProps {
    inventory: Inventory | null | undefined;
    /** Newer keys are on their way, so a mismatch with the hosts is expected. */
    refreshing?: boolean;
    report: HostReport | undefined;
    editing: boolean;
    onSaved: (result: SaveResult) => void;
    onReload: () => void;
    refreshKeys: () => void;
    onImport: () => void;
    importing: boolean;
    onEditingChange: (editing: boolean) => void;
    selectedKey?: string;
    request?: object;
    onSelect?: (id: string, passing: boolean) => void;
    navigation?: ReactNode;
    forwards?: ReactNode;
    notice?: ReactNode;
    onOpenHost?: (block: HostBlock) => void;
    organization?: Organization;
    activeGroup?: string;
}

export function useKeyList({
    inventory,
    refreshing,
    report,
    editing,
    onSaved,
    onReload,
    onEditingChange,
}: KeyListProps) {
    const [session, setSession] = useState<EditorSession>();
    const [generation, setGeneration] = useState(false);
    const [picker, setPicker] = useState<'ready' | 'choosing' | 'failed'>('ready');
    const [queue, setQueue] = useState<{ row: number; file: string; aliases: string[]; path: string }[]>([]);
    const [interrupted, setInterrupted] = useState(false);
    const current = inventory?.revision === report?.revision;
    const stale = !!inventory && !current && !refreshing;
    const loading = inventory === undefined || picker === 'choosing';
    const disabled = editing || loading;
    const editable = inventory && !disabled && current ? report : undefined;

    async function choose(pick: () => Promise<boolean>) {
        setPicker('choosing');
        onEditingChange(true);

        const [added] = await attempt(pick);

        setPicker(added == null ? 'failed' : 'ready');
        onEditingChange(false);

        if (added) onReload();
    }

    const edit = useCallback(
        (row: number, path: string, remove: boolean) => {
            const block = editable?.blocks[row];

            if (!editable || !block || block.kind !== 'host' || block.readOnly) return;

            const next = editorSession(editable, block);
            const identities = next.draft.identities;

            if (remove) {
                const index = identities.indexOf(path);

                if (index < 0) return;

                identities.splice(index, 1);
            } else {
                identities.push(path);
            }

            setSession(next);
            onEditingChange(true);
        },
        [editable, onEditingChange],
    );

    function assign(rows: number[], path: string) {
        if (!editable || !rows.length) return;

        const targets = rows.flatMap((row) => {
            const block = editable.blocks[row];

            return block?.kind === 'host' && !block.readOnly
                ? [{ file: block.file, aliases: block.aliases, path, row }]
                : [];
        });

        const first = targets[0];

        if (!first || targets.length !== rows.length) return;

        setInterrupted(false);
        setQueue(targets.slice(1));
        edit(first.row, path, false);
    }

    function cancel(refresh: boolean) {
        setQueue([]);
        setSession(undefined);
        onEditingChange(false);

        if (refresh) onReload();
    }

    function saved(result: SaveResult) {
        onSaved(result);

        const [next, ...remaining] = queue;

        if (!next) {
            cancel(false);

            return;
        }

        // Assignment can change line numbers but not declaration order, even for duplicate aliases.
        const block = result.report.blocks[next.row];

        if (
            result.workspacePending ||
            result.report.diagnostics.length ||
            result.report.blocks.length !== report?.blocks.length ||
            block?.kind !== 'host' ||
            block.readOnly ||
            block.file !== next.file ||
            block.aliases.length !== next.aliases.length ||
            block.aliases.some((alias, index) => alias !== next.aliases[index])
        ) {
            cancel(false);
            setInterrupted(true);

            return;
        }

        const nextSession = editorSession(result.report, block);

        if (nextSession.draft.identities.includes(next.path)) {
            cancel(false);
            setInterrupted(true);

            return;
        }

        nextSession.draft.identities.push(next.path);
        setQueue(remaining);
        setSession(nextSession);
    }

    return {
        session,
        generation,
        openGeneration: () => setGeneration(true),
        closeGeneration: () => setGeneration(false),
        cancel,
        saved,
        choose,
        picker,
        stale,
        editable,
        edit,
        assign,
        interrupted,
        loading,
        disabled,
    };
}
