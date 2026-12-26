import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { ForwardStatus } from '@/app/connections/types';

export function startForward(revision: string, listenPort: number) {
    return invoke<null>('start_forward', { revision, listenPort });
}

export function stopForward(listenPort: number) {
    return invoke<null>('stop_forward', { listenPort });
}

export function readForwards() {
    return invoke<ForwardStatus[]>('read_forwards');
}

export function listenForForwards(receive: (statuses: ForwardStatus[]) => void) {
    return listen<ForwardStatus[]>('forwards-changed', ({ payload }) => receive(payload));
}

export function trustServer(address: string, fingerprint: string) {
    return invoke<null>('trust_server', { address, fingerprint });
}

export function replaceServerKey(address: string, fingerprint: string) {
    return invoke<null>('replace_server_key', { address, fingerprint });
}

/** Rust keeps a correct passphrase in memory until sshoji quits. */
export function unlockKey(path: string, passphrase: string) {
    return invoke<null>('unlock_key', { path, passphrase });
}
