import { attempt } from '@logosdx/utils';
import { invoke } from '@tauri-apps/api/core';
import type { EditorSession, HostPreview, HostReport, SaveResult } from '@/app/hosts/types';

export type ReadFailure = 'homeUnavailable' | 'readFailed' | 'failed';

function failureStatus(error: unknown): ReadFailure {
    if (error === 'homeUnavailable' || error === 'readFailed') return error;
    return 'failed';
}

export async function readHosts(): Promise<HostReport | ReadFailure> {
    const [report, error] = await attempt(() => invoke<HostReport>('read_hosts'));
    return report ?? failureStatus(error);
}

async function edit<T>(command: string, payload: Record<string, unknown>) {
    const [result, error] = await attempt(() => invoke<T>(command, payload));
    if (error !== null) throw error;
    return result;
}

export function previewHost(session: EditorSession) {
    return edit<HostPreview>('preview_host', { session });
}

export function saveHost(id: string) {
    return edit<SaveResult>('save_host', { id });
}

export async function reloadSession(session: EditorSession): Promise<EditorSession> {
    const report = await readHosts();
    if (typeof report === 'string') throw 'failed';
    const { target } = session;
    if (target === null) {
        if (report.createReason) throw 'readOnly';
    } else {
        const block = report.blocks.find((item) => item.aliases.includes(target));
        if (!block || block.readOnly) throw 'readOnly';
    }
    return { ...session, revision: report.revision };
}
