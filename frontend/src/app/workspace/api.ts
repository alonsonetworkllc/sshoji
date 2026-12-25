import { attempt } from '@logosdx/utils';
import { invoke } from '@tauri-apps/api/core';
import type { Preferences, Settings, Workspace, WorkspaceAction } from '@/app/workspace/types';

export function readSettings() {
    return invoke<Settings>('read_settings');
}

export function saveSettings(settings: Preferences) {
    return invoke<Settings>('save_settings', { settings });
}

export async function readWorkspace(revision: string) {
    const [workspace] = await attempt(() => invoke<Workspace>('read_workspace', { revision }));

    return workspace ?? null;
}

export async function changeWorkspace(revision: string, action: WorkspaceAction): Promise<Workspace> {
    const { type, ...args } = action;
    const [workspace, error] = await attempt(() => invoke<Workspace>(type, { revision, ...args }));

    if (error !== null) throw error;

    return workspace;
}
