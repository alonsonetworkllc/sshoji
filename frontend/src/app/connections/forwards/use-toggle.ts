import { attempt } from '@logosdx/utils';
import { useState } from 'react';
import { startForward, stopForward } from '@/app/connections/api';
import { actionError, type ActionError } from '@/app/connections/errors';

export function useToggle(revision: string, listenPort: number) {
    const [error, setError] = useState<ActionError>();

    async function toggle(on: boolean) {
        setError(undefined);

        const [, failure] = await attempt(() => (on ? startForward(revision, listenPort) : stopForward(listenPort)));

        if (failure !== null) setError(actionError(failure));
    }

    return { error, toggle };
}
