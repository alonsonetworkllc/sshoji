import { attempt } from '@logosdx/utils';
import { Channel, invoke } from '@tauri-apps/api/core';
import { en as connections } from '@/app/connections/locales/en';
import type { Outcome } from '@/app/connections/types';
import { en } from '@/app/files/locales/en';
import type {
    CopyOutcome,
    CopyProgress,
    CopyRequest,
    Existing,
    FileEntry,
    FileError,
    Location,
    PlaceRequest,
} from '@/app/files/types';

function isFileError(error: unknown): error is FileError {
    return typeof error === 'string' && Object.hasOwn(en.errors, error);
}

function isOutcome(error: unknown): error is Outcome {
    if (typeof error === 'string') return Object.hasOwn(connections, error);

    return typeof error === 'object' && error !== null && ('unsupportedDirective' in error || 'unknownHost' in error);
}

function fileError(error: unknown): FileError {
    return isFileError(error) ? error : 'failed';
}

export async function openLocation(place: PlaceRequest): Promise<{ location: Location } | { problem: Outcome }> {
    const [location, error] = await attempt(() => invoke<Location>('open_location', { place }));

    if (location) return { location };

    return { problem: isOutcome(error) ? error : 'failed' };
}

export async function closeLocation(id: string) {
    await attempt(() => invoke('close_location', { id }));
}

export async function listFolder(id: string, path: string): Promise<FileEntry[] | FileError> {
    const [folder, error] = await attempt(() => invoke<{ entries: FileEntry[] }>('list_folder', { id, path }));

    return folder?.entries ?? fileError(error);
}

/** Shows an item of this device in Finder. */
export async function revealItem(id: string, path: string): Promise<FileError | undefined> {
    const [, error] = await attempt(() => invoke('reveal_item', { id, path }));

    return error ? fileError(error) : undefined;
}

export async function copyItems(
    id: string,
    request: CopyRequest,
    existing: Existing,
    onProgress: (progress: CopyProgress) => void,
): Promise<CopyOutcome> {
    const progress = new Channel(onProgress);
    const { from, paths, to, folder } = request;

    const [outcome, error] = await attempt(() =>
        invoke<CopyOutcome>('copy_items', { id, from, paths, to, folder, existing, progress }),
    );

    return outcome ?? { status: 'failed', error: fileError(error) };
}

export async function cancelCopy(id: string) {
    await attempt(() => invoke('cancel_copy', { id }));
}
