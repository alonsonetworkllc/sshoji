import { useMachine } from '@xstate/react';
import { installation } from '@/app/keys/install/machine';
import type { InstallTarget } from '@/app/keys/install/types';

export function useInstall(target: InstallTarget) {
    const [state, send] = useMachine(installation, { input: target });
    const { identity, accounts, user, review, refusal, problem } = state.context;

    return {
        step: state.value,
        identity,
        accounts,
        user,
        review,
        refusal,
        problem,
        open: (identity: string | null) => send({ type: 'open', identity }),
        choose: (name: string) => send({ type: 'choose', user: name }),
        install: () => send({ type: 'confirm' }),
    };
}
