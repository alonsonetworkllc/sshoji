import { invoke } from '@tauri-apps/api/core';
import { listen, TauriEvent } from '@tauri-apps/api/event';
import type { ImportResult, Inventory, KeyEntry } from '@/app/keys/types';

export interface GeneratedPair {
    path: string;
    publicPath: string;
    fingerprint: string;
}

export function generateKey(
    name: string,
    comment: string,
    passphrase: string,
    allowEmpty: boolean,
    algorithm: string,
    format: string,
) {
    return invoke<GeneratedPair>('generate_key', { name, comment, passphrase, allowEmpty, algorithm, format });
}

export function previewTrashKeys(entries: KeyEntry[], revision: string) {
    const keys = entries.map(({ path, fingerprint }) => ({ path, fingerprint }));

    return invoke<string>('preview_trash_keys', { keys, revision });
}

export function trashKeys(id: string) {
    return invoke<void>('trash_keys', { id });
}

export function fixKeyPermissions(path: string) {
    return invoke<void>('fix_key_permissions', { path });
}

export function chooseKeyImport() {
    return invoke<ImportResult[]>('choose_key_import');
}

export function importKey(id: string, name: string | null) {
    return invoke<ImportResult>('import_key', { id, name });
}

/** Reports import results, and whether files are being dragged over the window. */
export async function listenForImports(
    receive: (results: ImportResult[]) => void,
    setDragging: (dragging: boolean) => void,
) {
    const stops = await Promise.all([
        listen<ImportResult[]>('key-import', ({ payload }) => receive(payload)),
        listen<{ paths: string[] }>(TauriEvent.DRAG_ENTER, ({ payload }) => setDragging(payload.paths.length > 0)),
        listen(TauriEvent.DRAG_LEAVE, () => setDragging(false)),
        listen(TauriEvent.DRAG_DROP, () => setDragging(false)),
    ]);

    return () => Promise.all(stops.map((stop) => stop()));
}

export function readKeys(): Promise<Inventory> {
    return invoke<Inventory>('read_keys');
}

export function chooseKeyFile() {
    return invoke<boolean>('choose_key_file');
}

/** Resolves to the path to assign, or null when the user cancels. */
export function chooseIdentity() {
    return invoke<string | null>('choose_identity');
}

export function chooseKeyFolder() {
    return invoke<boolean>('choose_key_folder');
}

export function forgetKeyFolder(path: string) {
    return invoke<void>('forget_key_folder', { path });
}
