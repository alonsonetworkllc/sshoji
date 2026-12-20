import { useEffect, useMemo, useRef } from 'react';
import { useStore } from '@tanstack/react-form';
import { useMachine } from '@xstate/react';
import { editorMachine, type HostEditorProps } from '@/app/hosts/edit/machine';
import { draftSchema } from '@/app/hosts/edit/schema';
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

    const defaults = block?.draft ?? props.session.draft;
    const schema = useMemo(() => draftSchema(defaults), [defaults]);

    const form = useAppForm({
        defaultValues: defaults,
        validators: { onMount: schema, onChange: schema },
        onSubmit: ({ value }) => send({ type: 'preview', draft: value }),
    });

    useEffect(() => {
        if (block) form.reset(block.draft);
    }, [form, block]);

    const alias = useStore(form.store, (state) => state.values.alias);
    const target = props.session.row === null ? null : props.session.draft.alias;
    const action = target ? 'editor.edit' : 'editor.create';
    const title: 'editor.review' | 'editor.edit' | 'editor.create' = preview ? 'editor.review' : action;

    const heading = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        heading.current?.focus();
    }, [preview]);

    return {
        form,
        heading,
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

        opening: state.matches('opening'),
        applying: state.matches('applying'),
        previewing: state.matches('previewing'),
        saving: state.matches('saving'),
        reloading: state.matches('reloading'),
        needsReload: state.matches('conflict') || state.matches('reloading'),

        open: () => send({ type: 'open', draft: form.state.values }),
        apply: (text: string) => send({ type: 'apply', text }),
        dismiss: () => send({ type: 'dismiss' }),
        cancel: () => send({ type: 'cancel' }),
        back: () => send({ type: 'back' }),
        save: (id: string) => send({ type: 'save', id }),
        reload: () => send({ type: 'reload' }),
    };
}
