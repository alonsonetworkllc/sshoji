import { useCallback, useImperativeHandle, useRef, type Ref } from 'react';
import type { HTMLMotionProps } from 'motion/react';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import { bindings, useShortcuts, type Keypress, type Shortcuts } from '@/core/shortcuts';

interface Props extends Omit<HTMLMotionProps<'button'>, 'ref'> {
    shortcut: keyof Shortcuts;
    ref?: Ref<HTMLButtonElement | null>;
}

/** A button its shortcut can press, under the same conditions as a click. */
export function ShortcutButton({ shortcut, ref, ...props }: Props) {
    const button = useRef<HTMLButtonElement>(null);
    const { on } = useShortcuts();

    useImperativeHandle<HTMLButtonElement | null, HTMLButtonElement | null>(ref, () => button.current, []);

    const answer = useCallback(({ buttons }: Keypress) => {
        const node = button.current;

        if (!node || node.matches(':disabled') || node.closest('[inert], [hidden]')) return;

        const dialog = [...document.querySelectorAll('[role="dialog"]')].at(-1);

        if (dialog && !dialog.contains(node)) return;

        buttons.push(node);
    }, []);

    on(shortcut, answer);

    return <m.button ref={button} aria-keyshortcuts={bindings[shortcut].keys} {...props} {...press} />;
}
