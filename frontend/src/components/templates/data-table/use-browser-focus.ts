import { useEffect, useRef, type KeyboardEvent } from 'react';

export function useBrowserFocus(editing: boolean, loading: boolean) {
    const ref = useRef<HTMLElement>(null);
    const returning = useRef(false);

    useEffect(() => {
        if (!editing && loading) return;

        if (!editing && returning.current) {
            const list = ref.current;
            const row = list?.querySelector<HTMLButtonElement>('td button[aria-pressed=true]');
            const target = row ?? list?.querySelector<HTMLElement>('input[type=search], button:enabled');

            if (!list?.contains(document.activeElement)) target?.focus();
        }

        returning.current = editing;
    }, [editing, loading]);

    function onKeyDown(event: KeyboardEvent<HTMLElement>) {
        if (editing || !(event.metaKey || event.ctrlKey) || event.key !== 'f') return;

        const field = ref.current?.querySelector<HTMLInputElement>('input[type=search]');

        if (!field) return;

        event.preventDefault();
        field.focus();
        field.select();
    }

    return { ref, onKeyDown, hidden: editing };
}
