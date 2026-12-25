import { assign, fromCallback, sendTo, setup } from 'xstate';
import { cancelCopy, copyItems } from '@/app/files/api';
import type { CopyOutcome, CopyProgress, CopyRequest, Existing } from '@/app/files/types';

interface Context {
    job?: CopyRequest;
    existing: Existing;
    progress?: CopyProgress;
    outcome?: CopyOutcome;
}

type Event =
    | { type: 'copy'; job: CopyRequest }
    | { type: 'answer'; existing: Existing }
    | { type: 'progress'; progress: CopyProgress }
    | { type: 'finished'; outcome: CopyOutcome }
    | { type: 'cancel' }
    | { type: 'dismiss' };

const types: { context: Context; events: Event } = { context: { existing: 'ask' }, events: { type: 'dismiss' } };

export const transfer = setup({
    types,

    actors: {
        copy: fromCallback<{ type: 'cancel' }, Pick<Context, 'job' | 'existing'>>(({ input, sendBack, receive }) => {
            const { job, existing } = input;

            if (!job) return;

            const id = crypto.randomUUID();

            receive(() => void cancelCopy(id));

            void copyItems(id, job, existing, (progress) => sendBack({ type: 'progress', progress })).then((outcome) =>
                sendBack({ type: 'finished', outcome }),
            );
        }),
    },

    guards: {
        undecided: ({ event }) => event.type === 'finished' && event.outcome.status === 'ask',
    },
}).createMachine({
    context: { existing: 'ask' },
    initial: 'idle',

    states: {
        idle: {
            on: {
                copy: {
                    target: 'copying',
                    actions: assign({
                        job: ({ event }) => event.job,
                        existing: 'ask',
                        progress: undefined,
                        outcome: undefined,
                    }),
                },
                dismiss: { actions: assign({ outcome: undefined }) },
            },
        },

        copying: {
            invoke: { id: 'copy', src: 'copy', input: ({ context }) => context },

            initial: 'running',

            states: {
                running: {
                    on: { cancel: { target: 'stopping', actions: sendTo('copy', { type: 'cancel' }) } },
                },

                stopping: {},
            },

            on: {
                progress: { actions: assign({ progress: ({ event }) => event.progress }) },
                finished: [
                    {
                        guard: 'undecided',
                        target: 'asking',
                        actions: assign({ outcome: ({ event }) => event.outcome }),
                    },
                    { target: 'idle', actions: assign({ outcome: ({ event }) => event.outcome }) },
                ],
            },
        },

        asking: {
            on: {
                answer: {
                    target: 'copying',
                    actions: assign({
                        existing: ({ event }) => event.existing,
                        progress: undefined,
                        outcome: undefined,
                    }),
                },
                cancel: { target: 'idle', actions: assign({ outcome: undefined }) },
            },
        },
    },
});
