export interface Location {
    id: string;
    home: string;
}

export interface FileEntry {
    name: string;
    kind: 'file' | 'folder' | 'link' | 'other';
    /** True for links to folders too. */
    folder: boolean;
    size: number;
    modified: number | null;
    permissions: string;
    target: string | null;
}

export type FileError =
    | 'busy'
    | 'closed'
    | 'denied'
    | 'exists'
    | 'name'
    | 'protected'
    | 'trash'
    | 'notFound'
    | 'notFolder'
    | 'noSpace'
    | 'failed';

export type PlaceRequest = { kind: 'local' } | { kind: 'host'; revision: string; row: number; path: string | null };

export type Existing = 'ask' | 'replace' | 'keepBoth' | 'skip';

export interface CopyJob {
    kind: 'copy';
    from: string;
    paths: string[];
    to: string;
    folder: string;
    existing: Existing;
}

export interface Item {
    folder: string;
    name: string;
}

export interface ChosenItem {
    folder: string;
    entry: FileEntry;
}

export interface DeleteJob {
    kind: 'delete';
    location: string;
    /** Empty for this device, where items go to the Trash. */
    alias?: string;
    items: ChosenItem[];
    confirmed: boolean;
}

export type Job = CopyJob | DeleteJob;

/** Bytes for a copy, items for a deletion. */
export interface TransferProgress {
    done: number;
    total: number;
    name: string;
}

interface Failure {
    status: 'failed';
    error: FileError;
}

export type CopyOutcome =
    | { status: 'ask'; names: string[]; ssh: boolean }
    | { status: 'done'; copied: number; skipped: number }
    | { status: 'cancelled' }
    | Failure;

export type DeleteOutcome =
    | { status: 'confirm'; ssh: boolean }
    | { status: 'deleted'; removed: number; left: string[]; cancelled: boolean; error: FileError | null }
    | Failure;

export type Outcome = CopyOutcome | DeleteOutcome;

/** `confirm` means nothing changed yet, because it touches this device's own SSH folder. */
export type Change = 'done' | 'confirm';
