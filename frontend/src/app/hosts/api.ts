import { attempt } from '@logosdx/utils';
import { invoke } from '@tauri-apps/api/core';
import type {
    BlockRequest,
    BlockView,
    EditorSession,
    HostPreview,
    HostReport,
    SavedVersion,
    SaveResult,
} from '@/app/hosts/types';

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

export function readHostBlock(session: BlockRequest) {
    return edit<BlockView>('read_host_block', { session });
}

export function previewHost(session: EditorSession) {
    return edit<HostPreview>('preview_host_block', { session });
}

export function previewDeleteHosts(revision: string, rows: number[]) {
    return edit<HostPreview>('preview_delete_hosts', { revision, rows });
}

export function previewRestore(version: number) {
    return edit<HostPreview>('preview_restore', { version });
}

export async function readVersions(): Promise<SavedVersion[] | null> {
    const [versions] = await attempt(() => invoke<SavedVersion[]>('read_versions'));

    return versions;
}

export function saveHost(id: string) {
    return edit<SaveResult>('save_host', { id });
}

export async function reloadSession(session: EditorSession): Promise<EditorSession> {
    const report = await readHosts();

    if (typeof report === 'string') throw 'failed';

    const { revision } = report;

    if (session.row === null) {
        if (report.createReason) throw 'readOnly';

        return { ...session, revision };
    }

    const { source } = session;

    if (source?.repeated) throw 'readOnly';

    const matches = report.blocks.filter(
        (item) => (!source || item.file === source.file) && item.aliases.join(' ') === session.draft.alias,
    );

    if (matches.length !== 1 || matches[0].readOnly) throw 'readOnly';

    const [match] = matches;

    return {
        ...session,
        revision,
        row: report.blocks.indexOf(match),
        source: { file: match.file, line: match.line, repeated: false },
    };
}
