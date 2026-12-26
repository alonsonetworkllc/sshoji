import type { HTMLMotionProps } from 'motion/react';
import * as m from 'motion/react-m';
import type { ReactNode } from 'react';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { Hint } from '@/components/ui/tooltip/hint';
import { press } from '@/core/motion';
import type { Shortcuts } from '@/core/shortcuts';
import './style.scss';

interface Props extends Omit<HTMLMotionProps<'button'>, 'ref' | 'aria-label' | 'children'> {
    label: string;
    /** Shown on hover when the label says more than sighted users need. */
    hint?: string;
    shortcut?: keyof Shortcuts;
    children: ReactNode;
}

/** A borderless button for one icon. Takes the `accent` and `danger` modifiers. */
export function IconButton({ label, hint = label, shortcut, type = 'button', className = '', ...props }: Props) {
    const button = { ...props, type, 'aria-label': label, className: `icon-button ${className}` };

    if (shortcut) return <ShortcutButton shortcut={shortcut} hint={hint} {...button} />;

    return (
        <Hint text={hint}>
            <m.button {...button} {...press} />
        </Hint>
    );
}
