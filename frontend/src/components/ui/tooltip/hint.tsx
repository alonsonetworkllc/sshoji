import type { ReactElement } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip';
import { keysFor, type Shortcuts } from '@/core/shortcuts';
import './style.scss';

interface Props {
    /** Shown before the keys. A button with visible text needs only the keys. */
    text?: string;
    shortcut?: keyof Shortcuts;
    children: ReactElement;
}

/** Owns its tooltip: a shared one ignores the next hover when a pressed button leaves the page. */
export function Hint({ text, shortcut, children }: Props) {
    return (
        <Tooltip type="description" delay={350} container={document.body}>
            <TooltipTrigger render={children} />
            <TooltipContent className="hint" side="bottom" sideOffset={6}>
                {text && <span>{text}</span>}
                {shortcut &&
                    keysFor(shortcut).map((keys) => (
                        <kbd key={keys} aria-hidden="true">
                            {keys}
                        </kbd>
                    ))}
            </TooltipContent>
        </Tooltip>
    );
}
