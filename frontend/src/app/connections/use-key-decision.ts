import { attempt } from '@logosdx/utils';
import { useState } from 'react';

type Failure = 'expired' | 'changed' | 'failed';

function failure(error: unknown): Failure {
    return error === 'expired' || error === 'changed' ? error : 'failed';
}

/** Saves one reviewed server key. After a failure the review is over, so nothing can be confirmed. */
export function useKeyDecision(save: () => Promise<null>, saved: () => void) {
    const [error, setError] = useState<Failure>();
    const [saving, setSaving] = useState(false);

    async function confirm() {
        if (saving) return;

        setSaving(true);

        const [, reason] = await attempt(save);

        setSaving(false);

        if (reason) return setError(failure(reason));

        saved();
    }

    return { error, saving, confirm: error ? undefined : confirm };
}
