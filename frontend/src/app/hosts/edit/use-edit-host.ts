import { useEffect, useMemo, useRef } from 'react';
import { useMachine } from '@xstate/react';
import { editorMachine, type HostEditorProps } from '@/app/hosts/edit/machine';
import { draftSchema } from '@/app/hosts/edit/schema';
import { useAppForm } from '@/core/form';

export function useEditHost(props: HostEditorProps) {
    const [state, send] = useMachine(editorMachine, { input: props });
    const schema = useMemo(() => draftSchema(props.session.draft), [props.session.draft]);
    const form = useAppForm({
        defaultValues: props.session.draft,
        validators: { onMount: schema, onChange: schema },
        onSubmit: ({ value }) => send({ type: 'preview', draft: value }),
    });
    const { preview, error } = state.context;
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        heading.current?.focus();
    }, [preview]);

    return {
        form,
        heading,
        error,
        preview,
        target: props.session.target,
        previewing: state.matches('previewing'),
        saving: state.matches('saving'),
        reloading: state.matches('reloading'),
        needsReload: state.matches('conflict') || state.matches('reloading'),
        cancel: () => send({ type: 'cancel' }),
        back: () => send({ type: 'back' }),
        save: (id: string) => send({ type: 'save', id }),
        reload: () => send({ type: 'reload', draft: form.state.values }),
    };
}
