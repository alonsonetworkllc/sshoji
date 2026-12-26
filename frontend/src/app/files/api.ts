import { attempt } from '@logosdx/utils';
import { Channel, invoke } from '@tauri-apps/api/core';
import { en as connections } from '@/app/connections/locales/en';
import type { Outcome } from '@/app/connections/types';
import { en } from '@/app/files/locales/en';
import type {
    Change,
    CopyJob,
    CopyOutcome,
    DeleteJob,
    DeleteOutcome,
    FileEntry,
    FileError,
    Item,
    Location,
    PlaceRequest,
    TransferProgress,
} from '@/app/files/types';

function isFileError(error: unknown): error is FileError {
    return typeof error === 'string' && Object.hasOwn(en.errors, error);
}

function isOutcome(error: unknown): error is Outcome {
    if (typeof error === 'string') return Object.hasOwn(connections, error);

    return (
        typeof error === 'object' &&
        error !== null &&
        ['unsupportedDirective', 'unknownHost', 'changedHostKey', 'lockedIdentity', 'jump'].some((key) => key in error)
    );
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

/** Shows an item of this device in Finder or the Linux file manager. */
export async function revealItem(id: string, path: string): Promise<FileError | undefined> {
    const [, error] = await attempt(() => invoke('reveal_item', { id, path }));

    return error ? fileError(error) : undefined;
}

export async function copyItems(
    id: string,
    { from, paths, to, folder, existing }: CopyJob,
    onProgress: (progress: TransferProgress) => void,
): Promise<CopyOutcome> {
    const progress = new Channel(onProgress);

    const [outcome, error] = await attempt(() =>
        invoke<CopyOutcome>('copy_items', { id, from, paths, to, folder, existing, progress }),
    );

    return outcome ?? { status: 'failed', error: fileError(error) };
}

export async function deleteItems(
    id: string,
    { location, items: chosen, confirmed }: DeleteJob,
    onProgress: (progress: TransferProgress) => void,
): Promise<DeleteOutcome> {
    const progress = new Channel(onProgress);
    const items: Item[] = chosen.map(({ folder, entry }) => ({ folder, name: entry.name }));

    const [outcome, error] = await attempt(() =>
        invoke<DeleteOutcome>('delete_items', { id, location, items, confirmed, progress }),
    );

    return outcome ?? { status: 'failed', error: fileError(error) };
}

export async function renameItem(
    location: string,
    item: Item,
    name: string,
    confirmed: boolean,
): Promise<Change | FileError> {
    const [change, error] = await attempt(() => invoke<Change>('rename_item', { location, item, name, confirmed }));

    return change ?? fileError(error);
}

export async function createFolder(location: string, item: Item, confirmed: boolean): Promise<Change | FileError> {
    const [change, error] = await attempt(() => invoke<Change>('create_folder', { location, item, confirmed }));

    return change ?? fileError(error);
}

/** Stops a copy or a deletion. */
export async function cancelCopy(id: string) {
    await attempt(() => invoke('cancel_copy', { id }));
}
