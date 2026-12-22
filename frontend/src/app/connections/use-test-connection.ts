import { attempt } from '@logosdx/utils';
import { invoke } from '@tauri-apps/api/core';
import { useEffect, useRef, useState } from 'react';

type Result =
    | 'success'
    | 'stale'
    | 'unsupported'
    | 'unsupportedOption'
    | 'untrustedConfig'
    | 'ambiguousTarget'
    | 'conditionalConfig'
    | 'missingUser'
    | 'invalidTarget'
    | 'invalidPort'
    | 'missingIdentity'
    | 'multipleIdentities'
    | 'unresolvedIdentity'
    | 'identityNotAssigned'
    | 'identityUnavailable'
    | 'identityUnprotected'
    | 'identityUnsupported'
    | 'missingKnownHosts'
    | 'unreachable'
    | 'timeout'
    | 'hostKey'
    | 'authentication'
    | 'failed'
    | { unsupportedDirective: string };

export function useTestConnection(revision: string, row: number, path?: string) {
    const [result, setResult] = useState<Result>();
    const [pending, setPending] = useState(false);
    const [open, setOpen] = useState(false);
    const generation = useRef(0);

    useEffect(() => {
        if (!result) return;

        const timer = setTimeout(() => setOpen(false), 4000);

        return () => clearTimeout(timer);
    }, [result]);

    useEffect(() => {
        generation.current += 1;
        setOpen(false);
        setResult(undefined);
        setPending(false);

        return () => {
            generation.current += 1;
        };
    }, [revision, row, path]);

    async function test() {
        if (pending) return;

        const current = ++generation.current;

        setOpen(true);
        setPending(true);
        setResult(undefined);

        const [value] = await attempt(() => invoke<Result>('test_connection', { revision, row, path: path ?? null }));

        if (current !== generation.current) return;

        setResult(value ?? 'failed');
        setOpen(true);
        setPending(false);
    }

    return { result, pending, open, setOpen, test };
}
