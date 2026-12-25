import { useEffect } from 'react';
import { readHosts, type ReadFailure } from '@/app/hosts/api';
import type { HostReport } from '@/app/hosts/types';

const POLL_MS = 5000;

type Result = HostReport | ReadFailure;

function differs(before: Result, after: Result) {
    if (typeof before === 'string' || typeof after === 'string') return before !== after;

    return before.revision !== after.revision || before.status !== after.status;
}

/** Reads the SSH config while nothing is being edited, and reports only a changed one. */
export function useConfigPolling(result: Result | undefined, idle: boolean, onChange: (result: Result) => void) {
    useEffect(() => {
        if (!idle || result === undefined) return;

        let active = true;

        // An open dialog can hold row numbers that a new report would move.
        const blocked = () => !active || !!document.querySelector('[role="dialog"]');

        const timer = setInterval(() => {
            if (blocked()) return;

            void readHosts().then((next) => {
                if (!blocked() && differs(result, next)) onChange(next);
            });
        }, POLL_MS);

        return () => {
            active = false;
            clearInterval(timer);
        };
    }, [result, idle, onChange]);
}
