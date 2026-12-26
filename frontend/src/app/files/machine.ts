import { assign, fromCallback, sendTo, setup } from 'xstate';
import { cancelCopy, copyItems, deleteItems } from '@/app/files/api';
import type { Job, Outcome, TransferProgress } from '@/app/files/types';

interface Context {
    job?: Job;
    progress?: TransferProgress;
    outcome?: Outcome;
}

type Event =
    | { type: 'start'; job: Job }
    | { type: 'progress'; progress: TransferProgress }
    | { type: 'finished'; outcome: Outcome }
    | { type: 'cancel' }
    | { type: 'dismiss' };

const types: { context: Context; events: Event } = { context: {}, events: { type: 'dismiss' } };

export const transfer = setup({
    types,

    actors: {
        job: fromCallback<{ type: 'cancel' }, Job | undefined>(({ input: job, sendBack, receive }) => {
            if (!job) return;

            const id = crypto.randomUUID();
            const onProgress = (progress: TransferProgress) => sendBack({ type: 'progress', progress });
            const result = job.kind === 'copy' ? copyItems(id, job, onProgress) : deleteItems(id, job, onProgress);

            receive(() => void cancelCopy(id));

            void result.then((outcome) => sendBack({ type: 'finished', outcome }));
        }),
    },

    actions: {
        begin: assign({
            job: ({ context, event }) => (event.type === 'start' ? event.job : context.job),
            progress: undefined,
            outcome: undefined,
        }),
    },

    guards: {
        undecided: ({ event }) =>
            event.type === 'finished' && (event.outcome.status === 'ask' || event.outcome.status === 'confirm'),
    },
}).createMachine({
    context: {},
    initial: 'idle',

    states: {
        idle: {
            on: {
                start: { target: 'working', actions: 'begin' },
                dismiss: { actions: assign({ outcome: undefined }) },
            },
        },

        working: {
            invoke: { id: 'job', src: 'job', input: ({ context }) => context.job },

            initial: 'running',

            states: {
                running: {
                    on: { cancel: { target: 'stopping', actions: sendTo('job', { type: 'cancel' }) } },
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
                /** The same job again, with the answer in it. */
                start: { target: 'working', actions: 'begin' },
                cancel: { target: 'idle', actions: assign({ outcome: undefined }) },
            },
        },
    },
});
