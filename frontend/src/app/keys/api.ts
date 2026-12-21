import { invoke } from '@tauri-apps/api/core';
import type { Inventory } from '@/app/keys/types';

export function readKeys(): Promise<Inventory> {
    return invoke<Inventory>('read_keys');
}

export function chooseKeyFile() {
    return invoke<boolean>('choose_key_file');
}

export function chooseKeyFolder() {
    return invoke<boolean>('choose_key_folder');
}
