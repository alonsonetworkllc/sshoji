import { useStore } from '@tanstack/react-form';
import { TestConnection } from '@/app/connections/template';
import type { useEditHost } from '@/app/hosts/edit/use-edit-host';

export function TestDraft({ editor }: { editor: ReturnType<typeof useEditHost> }) {
    const draft = useStore(editor.form.store, (state) => state.values);

    // Subscribe to directive edits too. The request reads their current text.
    useStore(editor.additional.form.store, (state) => state.values);

    return <TestConnection draft={editor.request(draft)} />;
}
