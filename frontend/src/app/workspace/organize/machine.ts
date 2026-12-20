import { assertEvent, assign, fromPromise, setup } from 'xstate';
import { changeWorkspace } from '@/app/workspace/api';
import { en } from '@/app/workspace/organize/locales/en';
import type { Workspace, WorkspaceAction, WorkspaceError } from '@/app/workspace/types';

interface Save {
    type: 'save';
    revision: string;
    action: WorkspaceAction;
    committed: (workspace: Workspace) => void;
}

interface Context {
    error: WorkspaceError | null;
    confirmation: string | null;
}

type Event = Save | { type: 'confirm'; key: string } | { type: 'edit' };

const types: { context?: Context; events?: Event } = {};

function failure(error: unknown): WorkspaceError {
    if (typeof error === 'string' && isError(error)) return error;

    return 'failed';
}

function isError(value: string): value is WorkspaceError {
    return Object.hasOwn(en.errors, value);
}

const clear = { error: null, confirmation: null };

export const organization = setup({
    types,

    actors: {
        save: fromPromise<() => void, Save>(async ({ input }) => {
            const result = await changeWorkspace(input.revision, input.action);

            return () => input.committed(result);
        }),
    },
}).createMachine({
    context: clear,
    initial: 'editing',

    states: {
        editing: {
            on: {
                confirm: { actions: assign({ confirmation: ({ event }) => event.key, error: null }) },
                edit: { actions: assign(clear) },
                save: { target: 'saving', actions: assign(clear) },
            },
        },

        saving: {
            invoke: {
                src: 'save',

                input: ({ event }) => {
                    assertEvent(event, 'save');

                    return event;
                },

                onDone: {
                    target: 'saved',
                    actions: ({ event }) => event.output(),
                },

                onError: {
                    target: 'editing',
                    actions: assign({ error: ({ event }) => failure(event.error) }),
                },
            },
        },

        saved: {
            on: {
                edit: 'editing',
                confirm: { target: 'editing', actions: assign({ confirmation: ({ event }) => event.key }) },
                save: 'saving',
            },
        },
    },
});
