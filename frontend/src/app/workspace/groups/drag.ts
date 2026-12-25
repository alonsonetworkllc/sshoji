import { useContext, useEffect } from 'react';
import { RowSelection } from '@/components/templates/data-table/selection';
import { createPointerDrag } from '@/components/ui/drag/pointer-drag';

const { registerDropTarget, usePointerDrag } = createPointerDrag<{ kind: 'host' | 'key'; ids: string[] }>();

export { registerDropTarget };

export function useItemDrag(kind: 'host' | 'key', id: string, disabled: boolean) {
    const selection = useContext(RowSelection);

    useEffect(() => {
        if (disabled || !id || !selection) return;

        return selection.register(kind, id);
    }, [selection, kind, id, disabled]);

    return usePointerDrag(disabled, (_, shift) => ({ kind, ids: selection?.items(kind, id, shift) ?? [id] }));
}
