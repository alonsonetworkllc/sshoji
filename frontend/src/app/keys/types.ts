export interface KeyLink {
    row: number;
    alias: string;
    origin: 'explicit' | 'inherited' | 'default' | 'conditional';
    declared: string;
}

export interface KeyEntry {
    path: string;
    kind: 'private' | 'public' | 'certificate' | 'unknown';
    status: 'available' | 'missing' | 'locked' | 'unreadable' | 'unsafe' | 'unresolved' | 'invalid';
    algorithm: string | null;
    fingerprint: string | null;
    links: KeyLink[];
}

export interface Inventory {
    revision: string;
    keys: KeyEntry[];
    partial: boolean;
}
