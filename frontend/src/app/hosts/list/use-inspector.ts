import { useLayoutEffect, useMemo } from 'react';
import { useEditHost } from '@/app/hosts/edit/use-edit-host';
import type { HostBlock, HostReport } from '@/app/hosts/types';
import { editorSession } from './session';
import type { useHostList } from './use-host-list';

export function useInspector(report: HostReport, block: HostBlock, hosts: ReturnType<typeof useHostList>) {
    const session = useMemo(() => editorSession(report, block), [report, block]);
    const { setSession, cancel, saved } = hosts;
    const editor = useEditHost({ session, onCancel: cancel, onSaved: saved, summary: block });
    const locked = editor.dirty || editor.needsReload || !!editor.preview || editor.dialog !== null || editor.opening;

    useLayoutEffect(() => {
        setSession(locked ? session : undefined);
    }, [locked, setSession, session]);

    return editor;
}
