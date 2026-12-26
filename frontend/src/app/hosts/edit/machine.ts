import { assertEvent, assign, fromPromise, setup } from 'xstate';
import {
    previewDeleteHosts,
    previewHost,
    previewRestore,
    readHostBlock,
    reloadSession,
    saveHost,
} from '@/app/hosts/api';
import { en } from '@/app/hosts/edit/locales/en';
import { reviewOnly } from '@/app/hosts/rules';
import type {
    BlockRequest,
    BlockView,
    EditError,
    EditorSession,
    HostBlock,
    HostDraft,
    HostPreview,
    SaveResult,
} from '@/app/hosts/types';

export interface HostEditorProps {
    session: EditorSession;
    onCancel: (refresh: boolean) => void;
    onSaved: (result: SaveResult) => void;
    summary?: HostBlock;
    inline?: boolean;
}

interface EditorContext extends HostEditorProps {
    preview: HostPreview | null;
    dialog: string | null;
    original: string | null;
    block: BlockView | null;
    error: EditError | null;
    refreshOnCancel: boolean;
}

type EditorEvent =
    | { type: 'preview'; draft: HostDraft; text?: string }
    | { type: 'inspect' }
    | { type: 'cancel' }
    | { type: 'back' }
    | { type: 'save'; id: string }
    | { type: 'open'; draft: HostDraft; text?: string; clean: boolean }
    | { type: 'apply'; text: string }
    | { type: 'dismiss' }
    | { type: 'reload'; keepSource: boolean };

const types: { context?: EditorContext; events?: EditorEvent; input?: HostEditorProps } = {};

function isEditError(error: unknown): error is EditError {
    return typeof error === 'string' && Object.hasOwn(en.errors, error);
}

function failure({ event }: { event: { error: unknown } }): EditError {
    return isEditError(event.error) ? event.error : 'failed';
}

function request({ context, event }: { context: EditorContext; event: EditorEvent }) {
    assertEvent(event, ['preview', 'open']);

    const { revision, row } = context.session;

    return { revision, row, text: event.text ?? context.block?.text, draft: event.draft };
}

interface SheetRequest {
    session: BlockRequest;
    original: string | null;
    loadOriginal: boolean;
    clean: boolean;
}

async function openSheet({ session, original, loadOriginal, clean }: SheetRequest) {
    if (loadOriginal) {
        const { revision, row } = session;

        original = (await readHostBlock({ revision, row })).text;

        if (clean) return { original, dialog: original };
    }

    const { text } = await readHostBlock(session);

    return { original, dialog: text };
}

export const editorMachine = setup({
    types,

    actors: {
        read: fromPromise<BlockView, BlockRequest>(({ input }) => readHostBlock(input)),
        sheet: fromPromise(({ input }: { input: SheetRequest }) => openSheet(input)),
        preview: fromPromise<HostPreview, EditorSession>(({ input }) => previewHost(input)),
        ready: fromPromise<HostPreview, () => Promise<HostPreview>>(({ input }) => input()),
        save: fromPromise<SaveResult, string>(({ input }) => saveHost(input)),
        reload: fromPromise<EditorSession, EditorSession>(({ input }) => reloadSession(input)),
    },
}).createMachine({
    context: ({ input }) => ({
        ...input,
        dialog: null,
        original: null,
        block: null,
        preview: null,
        error: null,
        refreshOnCancel: false,
    }),
    initial: 'start',
    on: { cancel: '.cancelled' },

    states: {
        start: {
            always: [
                { guard: ({ context }) => reviewOnly(context.session), target: 'requesting' },
                { guard: ({ context }) => !!context.summary, target: 'editing' },
                { target: 'inspecting' },
            ],
        },
        inspecting: {
            always: {
                guard: ({ context }) => context.session.row === null || context.original !== null || !!context.error,
                target: 'editing',
            },
            invoke: {
                src: 'read',
                input: ({ context: { session } }) => ({ revision: session.revision, row: session.row }),
                onDone: { target: 'editing', actions: assign({ original: ({ event }) => event.output.text }) },
                onError: { target: 'editing', actions: assign({ error: failure }) },
            },
        },

        editing: {
            always: {
                guard: ({ context }) => context.error === 'stale' || context.error === 'readOnly',
                target: 'conflict',
            },
            on: {
                inspect: { target: 'inspecting', actions: assign({ error: null }) },
                preview: { target: 'previewing', actions: assign({ error: null }) },
                open: { target: 'opening', actions: assign({ error: null }) },
            },
        },

        opening: {
            invoke: {
                src: 'sheet',
                input: ({ context, event }) => {
                    assertEvent(event, 'open');

                    return {
                        session: request({ context, event }),
                        original: context.original,
                        loadOriginal: !!context.summary && context.original === null,
                        clean: event.clean,
                    };
                },
                onDone: { target: 'directives', actions: assign(({ event }) => event.output) },
                onError: { target: 'editing', actions: assign({ error: failure }) },
            },
        },

        directives: {
            on: {
                dismiss: {
                    target: 'inspecting',
                    actions: assign({
                        dialog: null,
                        error: ({ context }) =>
                            context.error === 'stale' || context.error === 'readOnly' ? context.error : null,
                    }),
                },
                apply: { target: 'applying', actions: assign({ error: null }) },
                reload: { target: 'reloading', actions: assign({ refreshOnCancel: true }) },
            },
        },

        applying: {
            invoke: {
                src: 'read',
                input: ({ context, event }) => {
                    assertEvent(event, 'apply');

                    const { revision, row } = context.session;

                    return { revision, row, text: event.text };
                },
                // A reload clears the original, and without it applied changes look unchanged.
                onDone: { target: 'inspecting', actions: assign({ dialog: null, block: ({ event }) => event.output }) },
                onError: { target: 'directives', actions: assign({ error: failure }) },
            },
        },

        requesting: {
            invoke: {
                src: 'ready',
                input: ({ context }) => {
                    const { revision, restore, delete: rows = [] } = context.session;
                    let request: Promise<HostPreview> | undefined;

                    // Strict Mode restarts the actor. A second native preview invalidates the first approval.
                    return () => (request ??= restore ? previewRestore(restore) : previewDeleteHosts(revision, rows));
                },
                onDone: { target: 'review', actions: assign({ preview: ({ event }) => event.output }) },
                onError: { target: 'editing', actions: assign({ error: failure }) },
            },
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
                back: [
                    { guard: ({ context }) => reviewOnly(context.session), target: 'cancelled' },
                    { target: 'editing', actions: assign({ preview: null }) },
                ],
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
            entry: assign({
                original: ({ context, event }) =>
                    event.type === 'reload' && event.keepSource ? context.original : null,
            }),
            invoke: {
                src: 'reload',
                input: ({ context }) => context.session,
                onDone: [
                    {
                        guard: ({ context }) => context.dialog !== null,
                        target: 'directives',
                        actions: assign({ session: ({ event }) => event.output, error: null }),
                    },
                    { target: 'inspecting', actions: assign({ session: ({ event }) => event.output }) },
                ],
                onError: [
                    {
                        guard: ({ context }) => context.dialog !== null,
                        target: 'directives',
                        actions: assign({ error: failure }),
                    },
                    { target: 'conflict', actions: assign({ error: failure }) },
                ],
            },
        },

        cancelled: { type: 'final', entry: ({ context }) => context.onCancel(context.refreshOnCancel) },

        saved: { type: 'final' },
    },
});
