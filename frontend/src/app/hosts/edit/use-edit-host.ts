import { useEffect, useMemo, useRef } from 'react';
import { useStore } from '@tanstack/react-form';
import { useMachine } from '@xstate/react';
import { useAdditional } from './use-additional';
import { editorMachine, type HostEditorProps } from '@/app/hosts/edit/machine';
import { draftSchema } from '@/app/hosts/edit/schema';
import type { BlockRequest, HostDraft } from '@/app/hosts/types';
import { useAppForm } from '@/core/form';

function ruleImpact(alias: string, target: string | null): 'editor.defaults' | 'editor.broad' | null {
    if (alias === '*' || target === '*') return 'editor.defaults';

    const shared = /[*?!\s]/;

    if (shared.test(alias) || (target && shared.test(target))) return 'editor.broad';

    return null;
}

export function useEditHost(props: HostEditorProps) {
    const [state, send] = useMachine(editorMachine, { input: props });
    const { preview, error, dialog, block } = state.context;

    const baseline = props.session.draft;
    const additional = useAdditional(block ?? state.context.original, baseline, props.summary, state.context.original);
    const inline = !!props.inline || !!props.summary;
    const unread = !!block && !!props.summary && state.context.original === null;
    const waiting = unread || (additional.dirty && !additional.loaded);

    useEffect(() => {
        if (waiting && !error) send({ type: 'inspect' });
    }, [waiting, error, send]);

    const defaults = block?.draft ?? baseline;
    const schema = useMemo(() => draftSchema(defaults), [defaults]);

    const panel = useRef<HTMLElement>(null);
    const notice = useRef<HTMLParagraphElement>(null);

    const form = useAppForm({
        defaultValues: defaults,
        validators: { onMount: schema, onChange: schema },
        onSubmit: ({ value }) => {
            if (!waiting && (!inline || dirty || props.session.row === null))
                send({ type: 'preview', draft: value, text: additional.changedText() });
        },
        onSubmitInvalid: () => {
            requestAnimationFrame(() => {
                const invalid = panel.current?.querySelector<HTMLInputElement>('input[aria-invalid=true]');

                invalid?.focus();
                invalid?.scrollIntoView?.({ block: 'center' });
            });
        },
    });

    useEffect(() => {
        if (block) form.reset(block.draft);
    }, [form, block]);

    const changed = useStore(
        form.store,
        ({ values }) =>
            values.alias !== baseline.alias ||
            values.destination !== baseline.destination ||
            values.port !== baseline.port ||
            values.user !== baseline.user ||
            values.identities.length !== baseline.identities.length ||
            values.identities.some((path, index) => path !== baseline.identities[index]),
    );

    const dirty = changed || additional.changed;
    const alias = useStore(form.store, (state) => state.values.alias);
    const target = props.session.row === null ? null : props.session.draft.alias;
    const title: 'editor.edit' | 'editor.create' = target ? 'editor.edit' : 'editor.create';

    const heading = useRef<HTMLHeadingElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const reloadTrigger = useRef<HTMLButtonElement>(null);
    const reviewTrigger = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (inline) {
            if (props.session.row === null) panel.current?.querySelector<HTMLInputElement>('input')?.focus();

            return;
        }

        panel.current?.scrollIntoView?.({ block: 'start' });
        heading.current?.focus({ preventScroll: true });
    }, [inline, props.session.row]);

    const alert = dialog === null && error;

    useEffect(() => {
        if (!alert) return;

        // The pinned header can wrap to any height, so keep the notice clear of the top edge.
        if (notice.current) notice.current.scrollIntoView?.({ block: 'center' });
        else panel.current?.scrollIntoView?.({ block: 'start' });
    }, [alert]);

    return {
        form,
        dirty,
        heading,
        trigger,
        reloadTrigger,
        reviewTrigger,
        retryRead: waiting && !!error && state.matches('editing'),
        panel,
        notice,
        additional,
        error,
        preview,
        target,
        title,
        source: state.context.session.source,
        defaults,
        dialog,
        applied: !!block,
        multiple: /\s/.test(defaults.alias),
        impact: ruleImpact(alias, target),
        requireDestination: !defaults.alias && !/[*?]/.test(alias),

        inspect: () => send({ type: 'inspect' }),
        inspecting: waiting || state.matches('inspecting'),
        opening: state.matches('opening'),
        applying: state.matches('applying'),
        previewing: state.matches('previewing') || state.matches('requesting'),
        saving: state.matches('saving'),
        reloading: state.matches('reloading'),
        needsReload: state.matches('conflict') || state.matches('reloading'),

        request: (draft: HostDraft): BlockRequest => ({
            revision: state.context.session.revision,
            row: state.context.session.row,
            text: additional.changedText() ?? block?.text,
            draft,
        }),
        open: () => send({ type: 'open', draft: form.state.values, text: additional.changedText(), clean: !dirty }),
        apply: (text: string) => send({ type: 'apply', text }),
        dismiss: () => send({ type: 'dismiss' }),
        cancel: () => send({ type: 'cancel' }),
        back: () => send({ type: 'back' }),
        save: (id: string) => send({ type: 'save', id }),
        reload: () => send({ type: 'reload', keepSource: additional.changedText() !== undefined }),
    };
}
