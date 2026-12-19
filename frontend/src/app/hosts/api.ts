import { attempt } from '@logosdx/utils';
import { invoke } from '@tauri-apps/api/core';
import type { HostReport } from '@/app/hosts/types';

export type ReadFailure = 'homeUnavailable' | 'readFailed' | 'failed';

function failureStatus(error: unknown): ReadFailure {
    if (error === 'homeUnavailable' || error === 'readFailed') return error;
    return 'failed';
}

export async function readHosts(): Promise<HostReport | ReadFailure> {
    const [report, error] = await attempt(() => invoke<HostReport>('read_hosts'));
    return report ?? failureStatus(error);
}
