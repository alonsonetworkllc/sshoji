import { assign, fromCallback, sendTo, setup } from 'xstate';
import { closeKeyInstall, installKey, openKeyInstall, reviewKeyInstall } from '@/app/keys/install/api';
import type { Account, InstallFailure, InstallProblem, InstallReview, InstallTarget } from '@/app/keys/install/types';

interface Session {
    target: InstallTarget;
    /** The key that signs in, when the host has several. */
    identity: string | null;
}

interface Context extends Session {
    accounts: Account[];
    user: string;
    review?: InstallReview;
    refusal?: InstallFailure;
    problem?: InstallProblem;
}

type Command = { type: 'review'; user: string } | { type: 'install' };

type Event =
    | { type: 'open'; identity: string | null }
    | { type: 'choose'; user: string }
    | { type: 'confirm' }
    | { type: 'opened'; accounts: Account[] }
    | { type: 'reviewed'; review: InstallReview }
    | { type: 'refused'; error: InstallFailure }
    | { type: 'installed' }
    | { type: 'failed'; problem: InstallProblem };

const types: { context?: Context; events?: Event; input?: InstallTarget } = {};

const session = fromCallback<Command, Session, Event>(({ input, sendBack, receive }) => {
    let active = true;
    let id: string | undefined;

    void openKeyInstall(input.target, input.identity).then((result) => {
        if (!('id' in result)) return sendBack({ type: 'failed', problem: result });

        if (!active) return void closeKeyInstall(result.id);

        id = result.id;
        sendBack({ type: 'opened', accounts: result.accounts });
    });

    receive((command) => {
        if (!id) return;

        if (command.type === 'review')
            return void reviewKeyInstall(id, command.user).then((result) =>
                sendBack(
                    typeof result === 'string'
                        ? { type: 'refused', error: result }
                        : { type: 'reviewed', review: result },
                ),
            );

        void installKey(id).then((error) =>
            sendBack(error ? { type: 'failed', problem: { install: error } } : { type: 'installed' }),
        );
    });

    return () => {
        active = false;

        if (id) void closeKeyInstall(id);
    };
});

/** Stays signed in from the user list to the result. Opening again starts a new session. */
export const installation = setup({
    types,
    actors: { session },

    guards: {
        ended: ({ event }) => event.type === 'refused' && ['lost', 'expired', 'failed'].includes(event.error),
    },
}).createMachine({
    id: 'installation',
    context: ({ input }) => ({ target: input, identity: null, accounts: [], user: '' }),
    invoke: { id: 'session', src: 'session', input: ({ context }) => context },
    initial: 'opening',

    on: {
        failed: { target: '.problem', actions: assign({ problem: ({ event }) => event.problem }) },
    },

    states: {
        opening: {
            on: { opened: { target: 'users', actions: assign({ accounts: ({ event }) => event.accounts }) } },
        },

        users: {
            on: {
                choose: {
                    target: 'checking',
                    actions: [
                        assign({ user: ({ event }) => event.user, refusal: undefined }),
                        sendTo('session', ({ event }) => ({ type: 'review', user: event.user })),
                    ],
                },
            },
        },

        checking: {
            on: {
                reviewed: { target: 'review', actions: assign({ review: ({ event }) => event.review }) },
                refused: [
                    {
                        guard: 'ended',
                        target: 'problem',
                        actions: assign({ problem: ({ event }) => ({ install: event.error }) }),
                    },
                    { target: 'users', actions: assign({ refusal: ({ event }) => event.error }) },
                ],
            },
        },

        review: {
            on: { confirm: { target: 'installing', actions: sendTo('session', { type: 'install' }) } },
        },

        installing: {
            on: { installed: 'done' },
        },

        problem: {
            on: {
                open: {
                    target: '#installation',
                    reenter: true,
                    actions: assign({ identity: ({ event }) => event.identity }),
                },
            },
        },

        done: {},
    },
});
