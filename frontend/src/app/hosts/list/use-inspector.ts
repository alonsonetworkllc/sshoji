import { useLayoutEffect, useMemo } from 'react';
import { useEditHost } from '@/app/hosts/edit/use-edit-host';
import type { HostBlock, HostReport } from '@/app/hosts/types';
import { editorSession } from './session';
import type { useHostList } from './use-host-list';

export function useInspector(report: HostReport, block: HostBlock | undefined, hosts: ReturnType<typeof useHostList>) {
    const existing = useMemo(() => editorSession(report, block), [report, block]);
    const session = block ? existing : (hosts.session ?? existing);
    const { setSession, cancel, saved } = hosts;
    const editor = useEditHost({ session, onCancel: cancel, onSaved: saved, summary: block, inline: true });
    const locked = editor.dirty || editor.needsReload || !!editor.preview || editor.dialog !== null || editor.opening;

    useLayoutEffect(() => {
        if (block) setSession(locked ? session : undefined);
    }, [block, locked, setSession, session]);

    return editor;
}
