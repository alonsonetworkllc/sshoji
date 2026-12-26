import { useImperativeHandle, useRef, type Ref } from 'react';
import type { HTMLMotionProps } from 'motion/react';
import * as m from 'motion/react-m';
import { ShortcutHint } from '@/components/ui/tooltip/shortcut-hint';
import { press } from '@/core/motion';
import { bindings, type Shortcuts } from '@/core/shortcuts';
import { useShortcutTarget } from './use-shortcut-target';

interface Props extends Omit<HTMLMotionProps<'button'>, 'ref'> {
    shortcut: keyof Shortcuts;
    /** Shown on hover before the keys. A button with visible text needs only the keys. */
    hint?: string;
    ref?: Ref<HTMLButtonElement | null>;
}

/** A button its shortcut can press, under the same conditions as a click. */
export function ShortcutButton({ shortcut, hint, ref, ...props }: Props) {
    const button = useRef<HTMLButtonElement>(null);

    useImperativeHandle<HTMLButtonElement | null, HTMLButtonElement | null>(ref, () => button.current, []);

    useShortcutTarget(shortcut, button);

    return (
        <ShortcutHint text={hint} shortcut={shortcut}>
            <m.button ref={button} aria-keyshortcuts={bindings[shortcut].keys} {...props} {...press} />
        </ShortcutHint>
    );
}
