import { type ComponentProps, useEffect, useRef } from 'react';
import type { Tooltip } from '@ui-sdk/react/tooltip';

const delay = 1000;

type ChangeOpen = NonNullable<ComponentProps<typeof Tooltip>['onOpenChange']>;

/** Opens a hint once the pointer has rested for a second. The library skips its own delay right after another hint. */
export function useHintDelay(setOpen: (open: boolean) => void) {
    const timer = useRef<number>(undefined);
    const rested = useRef(false);

    const stop = () => window.clearTimeout(timer.current);

    useEffect(() => () => window.clearTimeout(timer.current), []);

    const onOpenChange: ChangeOpen = (open, details) => {
        stop();
        rested.current = false;

        if (!open || details.reason !== 'trigger-hover') return setOpen(open);

        details.cancel();
        timer.current = window.setTimeout(() => {
            rested.current = true;
            setOpen(true);
        }, delay);
    };

    // The library only closes what it opened itself, so a rested hint closes here.
    const onPointerLeave = () => {
        stop();

        if (rested.current) setOpen(false);

        rested.current = false;
    };

    return { root: { delay: 0, onOpenChange }, trigger: { onPointerDown: stop, onPointerLeave } };
}
