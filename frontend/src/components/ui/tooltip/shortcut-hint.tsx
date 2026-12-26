import type { ReactElement } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip';
import { keysFor, type Shortcuts } from '@/core/shortcuts';
import './style.scss';

interface Props {
    /** Shown before the keys. */
    text?: string;
    shortcut: keyof Shortcuts;
    children: ReactElement;
}

/**
 * A hint that lists a button's keys. It is not the shared hint, which skips its next opening when a
 * pressed button leaves the page, as Save does when it closes its dialog.
 */
export function ShortcutHint({ text, shortcut, children }: Props) {
    return (
        <Tooltip type="description" delay={350} container={document.body}>
            <TooltipTrigger render={children} />
            <TooltipContent className="hint" side="bottom" sideOffset={6}>
                {text && <span>{text}</span>}
                {keysFor(shortcut).map((keys) => (
                    <kbd key={keys} aria-hidden="true">
                        {keys}
                    </kbd>
                ))}
            </TooltipContent>
        </Tooltip>
    );
}
