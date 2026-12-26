import { useCallback, type RefObject } from 'react';
import { useShortcuts, type Keypress, type Shortcuts } from '@/core/shortcuts';

/** Lets a shortcut press the button, under the same conditions as a click. */
export function useShortcutTarget(shortcut: keyof Shortcuts, button: RefObject<HTMLButtonElement | null>) {
    const { on } = useShortcuts();

    const answer = useCallback(
        ({ buttons }: Keypress) => {
            const node = button.current;

            if (!node || node.matches(':disabled') || node.closest('[inert], [hidden]')) return;

            const dialog = [...document.querySelectorAll('[role="dialog"]')].at(-1);

            if (dialog && !dialog.contains(node)) return;

            buttons.push(node);
        },
        [button],
    );

    on(shortcut, answer);
}
