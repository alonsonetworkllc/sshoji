import { type ReactElement, useState } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip';
import { keysFor, type Shortcuts } from '@/core/shortcuts';
import { useHintDelay } from './use-hint-delay';
import './style.scss';

interface Props {
    /** Shown before the keys. A button with visible text needs only the keys. */
    text?: string;
    shortcut?: keyof Shortcuts;
    children: ReactElement;
}

/** Owns its tooltip: a shared one ignores the next hover when a pressed button leaves the page. */
export function Hint({ text, shortcut, children }: Props) {
    // Undefined until the first hover, because the library sets up a controlled tooltip at once.
    const [open, setOpen] = useState<boolean>();
    const { root, trigger } = useHintDelay(setOpen);

    return (
        <Tooltip {...root} open={open} type="description" container={document.body}>
            <TooltipTrigger {...trigger} render={children} />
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
