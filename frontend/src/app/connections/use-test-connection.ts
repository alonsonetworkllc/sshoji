import { attempt } from '@logosdx/utils';
import { invoke } from '@tauri-apps/api/core';
import { useEffect, useRef, useState } from 'react';
import type { BlockRequest } from '@/app/hosts/types';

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

export type Target = { revision: string; row: number; path?: string } | { draft: BlockRequest };

export function useTestConnection(target: Target) {
    const [command, input] =
        'draft' in target
            ? ['test_host_draft', { session: target.draft }]
            : ['test_connection', { revision: target.revision, row: target.row, path: target.path ?? null }];

    const key = JSON.stringify(input);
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
    }, [command, key]);

    async function test() {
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

    return { result, pending, open, setOpen, test };
}
