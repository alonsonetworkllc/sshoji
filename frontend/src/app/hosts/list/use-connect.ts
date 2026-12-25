import { useState } from 'react';
import { actionError, type ActionError } from '@/app/connections/errors';
import type { Organization } from '@/app/hosts/list/use-organization';
import type { Machine } from '@/app/workspace/types';

export function useConnect({ change }: Organization, chooseTerminal: () => void) {
    const [failure, setFailure] = useState<{ alias: string; error: ActionError }>();

    function connect({ id, alias }: Machine) {
        setFailure(undefined);

        change({ type: 'connect_host', id }, undefined, (error) => {
            if (error === 'noTerminal') chooseTerminal();
            else setFailure({ alias, error: actionError(error) });
        });
    }

    return { connect, failure };
}
