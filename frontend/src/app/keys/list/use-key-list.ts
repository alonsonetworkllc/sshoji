import { attempt } from '@logosdx/utils';
import { useCallback, useState } from 'react';
import { editorSession } from '@/app/hosts/list/session';
import type { EditorSession, HostReport, SaveResult } from '@/app/hosts/types';
import type { Inventory } from '@/app/keys/types';

export interface KeyListProps {
    inventory: Inventory | null | undefined;
    report: HostReport | undefined;
    editing: boolean;
    onSaved: (result: SaveResult) => void;
    onReload: () => void;
    refreshKeys: () => void;
    onImport: () => void;
    importing: boolean;
    onEditingChange: (editing: boolean) => void;
}

export function useKeyList({ inventory, report, editing, onSaved, onReload, onEditingChange }: KeyListProps) {
    const [session, setSession] = useState<EditorSession>();
    const [generation, setGeneration] = useState({ id: 0, open: false });
    const [picker, setPicker] = useState<'ready' | 'choosing' | 'failed'>('ready');
    const stale = !!inventory && inventory.revision !== report?.revision;
    const loading = inventory === undefined || picker === 'choosing';
    const disabled = editing || loading;
    const editable = inventory && !disabled && !stale ? report : undefined;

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

    function cancel(refresh: boolean) {
        setSession(undefined);
        onEditingChange(false);

        if (refresh) onReload();
    }

    function saved(result: SaveResult) {
        cancel(false);
        onSaved(result);
    }

    return {
        session,
        generation,
        openGeneration: () => setGeneration(({ id }) => ({ id: id + 1, open: true })),
        closeGeneration: () => setGeneration(({ id }) => ({ id, open: false })),
        cancel,
        saved,
        choose,
        picker,
        stale,
        editable,
        edit,
        loading,
        disabled,
    };
}
