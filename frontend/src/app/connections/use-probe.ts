import { attempt } from '@logosdx/utils';
import { invoke, type InvokeArgs } from '@tauri-apps/api/core';
import { useEffect, useRef, useState } from 'react';

const HINT_MS = 4000;
/** Lets the hint fade out before its text changes. */
const FADE_MS = 300;

/** A pass is only true for a moment. A failure stays, so its reason can still be read. */
function passed(result: unknown) {
    return result === 'success' || (typeof result === 'object' && result !== null && 'reachable' in result);
}

/** Runs one connection check and drops its result when the target changes. */
export function useProbe<Result>(command: string, input: InvokeArgs) {
    const key = JSON.stringify(input);
    const [result, setResult] = useState<Result | 'failed'>();
    const [pending, setPending] = useState(false);
    const [open, setOpen] = useState(false);
    const generation = useRef(0);

    useEffect(() => {
        if (!result) return;

        const close = setTimeout(() => setOpen(false), HINT_MS);
        const reset = passed(result) ? setTimeout(() => setResult(undefined), HINT_MS + FADE_MS) : undefined;

        return () => {
            clearTimeout(close);
            clearTimeout(reset);
        };
    }, [result]);

    useEffect(() => {
        generation.current += 1;
        setOpen(false);
        setResult(undefined);
        setPending(false);

        return () => {
            generation.current += 1;
        };
    }, [command, key]);

    async function run() {
        if (pending) return;

        const current = ++generation.current;

        setOpen(true);
        setPending(true);
        setResult(undefined);

        const [value] = await attempt(() => invoke<Result>(command, input));

        if (current !== generation.current) return;

        setResult(value ?? 'failed');
        setOpen(true);
        setPending(false);
    }

    return { result, pending, open, setOpen, run };
}

export type Probe = Omit<ReturnType<typeof useProbe>, 'result'>;
