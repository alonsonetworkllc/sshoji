import { assertEvent, assign, fromPromise, setup } from 'xstate';
import { previewHost, reloadSession, saveHost } from '@/app/hosts/api';
import { en } from '@/app/hosts/edit/en';
import type { EditError, EditorSession, HostDraft, HostPreview, SaveResult } from '@/app/hosts/types';

export interface HostEditorProps {
    session: EditorSession;
    onCancel: (refresh: boolean) => void;
    onSaved: (result: SaveResult) => void;
}

interface EditorContext extends HostEditorProps {
    preview: HostPreview | null;
    error: EditError | null;
    refreshOnCancel: boolean;
}

type EditorEvent =
    | { type: 'preview'; draft: HostDraft }
    | { type: 'cancel' }
    | { type: 'back' }
    | { type: 'save'; id: string }
    | { type: 'reload'; draft: HostDraft };

const types: { context?: EditorContext; events?: EditorEvent; input?: HostEditorProps } = {};

function isEditError(error: unknown): error is EditError {
    return typeof error === 'string' && Object.hasOwn(en.errors, error);
}

function failure({ event }: { event: { error: unknown } }): EditError {
    return isEditError(event.error) ? event.error : 'failed';
}

function request({ context, event }: { context: EditorContext; event: EditorEvent }) {
    assertEvent(event, ['preview', 'reload']);
    return { ...context.session, draft: event.draft };
}

export const editorMachine = setup({
    types,
    actors: {
        preview: fromPromise<HostPreview, EditorSession>(({ input }) => previewHost(input)),
        save: fromPromise<SaveResult, string>(({ input }) => saveHost(input)),
        reload: fromPromise<EditorSession, EditorSession>(({ input }) => reloadSession(input)),
    },
}).createMachine({
    context: ({ input }) => ({ ...input, preview: null, error: null, refreshOnCancel: false }),
    initial: 'editing',
    on: { cancel: '.cancelled' },
    states: {
        editing: {
            always: {
                guard: ({ context }) => context.error === 'stale' || context.error === 'readOnly',
                target: 'conflict',
            },
            on: { preview: { target: 'previewing', actions: assign({ error: null }) } },
        },
        previewing: {
            invoke: {
                src: 'preview',
                input: request,
                onDone: { target: 'review', actions: assign({ preview: ({ event }) => event.output }) },
                onError: { target: 'editing', actions: assign({ error: failure }) },
            },
        },
        review: {
            on: {
                back: { target: 'editing', actions: assign({ preview: null }) },
                save: 'saving',
            },
        },
        saving: {
            on: { cancel: {} },
            invoke: {
                src: 'save',
                input: ({ event }) => {
                    assertEvent(event, 'save');
                    return event.id;
                },
                onDone: { target: 'saved', actions: ({ context, event }) => context.onSaved(event.output) },
                onError: { target: 'editing', actions: assign({ preview: null, error: failure }) },
            },
        },
        conflict: {
            entry: assign({ refreshOnCancel: true }),
            on: { reload: { target: 'reloading', actions: assign({ error: null }) } },
        },
        reloading: {
            invoke: {
                src: 'reload',
                input: request,
                onDone: { target: 'editing', actions: assign({ session: ({ event }) => event.output }) },
                onError: { target: 'conflict', actions: assign({ error: failure }) },
            },
        },
        cancelled: { type: 'final', entry: ({ context }) => context.onCancel(context.refreshOnCancel) },
        saved: { type: 'final' },
    },
});
