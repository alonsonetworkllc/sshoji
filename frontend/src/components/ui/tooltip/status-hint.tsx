import type { ReactElement } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip';
import { useHintDelay } from './use-hint-delay';
import './style.scss';

interface Props {
    text: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    side?: 'top' | 'bottom';
    children: ReactElement;
}

/** A hint that also reports a result, so its owner can open it and it stays open on a press. */
export function StatusHint({ text, open, onOpenChange, side = 'bottom', children }: Props) {
    const { root, trigger } = useHintDelay(onOpenChange);

    return (
        <Tooltip {...root} open={open} type="description" container={document.body} closeOnPress={false}>
            <TooltipTrigger {...trigger} render={children} />
            <TooltipContent className="hint" side={side} sideOffset={6} align="end">
                <span role="status">{text}</span>
            </TooltipContent>
        </Tooltip>
    );
}
