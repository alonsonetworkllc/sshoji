import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { ImportResult, Inventory } from '@/app/keys/types';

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

export function previewTrashKey(path: string, revision: string, fingerprint: string | null) {
    return invoke<string>('preview_trash_key', { path, revision, fingerprint });
}

export function trashKey(id: string) {
    return invoke<void>('trash_key', { id });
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

export function listenForImports(receive: (results: ImportResult[]) => void) {
    return listen<ImportResult[]>('key-import', ({ payload }) => receive(payload));
}

export function readKeys(): Promise<Inventory> {
    return invoke<Inventory>('read_keys');
}

export function chooseKeyFile() {
    return invoke<boolean>('choose_key_file');
}

export function chooseKeyFolder() {
    return invoke<boolean>('choose_key_folder');
}
