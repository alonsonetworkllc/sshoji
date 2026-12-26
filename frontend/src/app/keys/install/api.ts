import { attempt } from '@logosdx/utils';
import { invoke } from '@tauri-apps/api/core';
import { en } from '@/app/keys/install/locales/en';
import type {
    InstallFailure,
    InstallProblem,
    InstallReview,
    InstallTarget,
    OpenedInstall,
} from '@/app/keys/install/types';

function isFailure(error: unknown): error is InstallFailure {
    return typeof error === 'string' && Object.hasOwn(en.errors, error);
}

function isProblem(error: unknown): error is InstallProblem {
    return typeof error === 'object' && error !== null && ('connection' in error || 'install' in error);
}

/** Signs in to a host and lists its users. `identity` picks the key that signs in when the host has several. */
export async function openKeyInstall(
    { revision, row, path }: InstallTarget,
    identity: string | null,
): Promise<OpenedInstall | InstallProblem> {
    const [opened, error] = await attempt(() =>
        invoke<OpenedInstall>('open_key_install', { revision, row, identity, key: path }),
    );

    if (opened) return opened;

    return isProblem(error) ? error : { install: 'failed' };
}

export async function reviewKeyInstall(id: string, user: string): Promise<InstallReview | InstallFailure> {
    const [review, error] = await attempt(() => invoke<InstallReview>('review_key_install', { id, user }));

    if (review) return review;

    return isFailure(error) ? error : 'failed';
}

export async function installKey(id: string): Promise<InstallFailure | undefined> {
    const [, error] = await attempt(() => invoke('install_key', { id }));

    if (!error) return undefined;

    return isFailure(error) ? error : 'failed';
}

export async function closeKeyInstall(id: string) {
    await attempt(() => invoke('close_key_install', { id }));
}
