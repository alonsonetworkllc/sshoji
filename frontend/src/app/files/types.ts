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

export type FileError = 'closed' | 'denied' | 'notFound' | 'notFolder' | 'noSpace' | 'failed';

export type PlaceRequest = { kind: 'local' } | { kind: 'host'; revision: string; row: number; path: string | null };

export type Existing = 'ask' | 'replace' | 'keepBoth' | 'skip';

export interface CopyRequest {
    from: string;
    paths: string[];
    to: string;
    folder: string;
}

export interface CopyProgress {
    done: number;
    total: number;
    name: string;
}

export type CopyOutcome =
    | { status: 'ask'; names: string[]; ssh: boolean }
    | { status: 'done'; copied: number; skipped: number }
    | { status: 'cancelled' }
    | { status: 'failed'; error: FileError };
