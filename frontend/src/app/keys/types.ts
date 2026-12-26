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
    reason?:
        | 'missing'
        | 'empty'
        | 'malformed'
        | 'binary'
        | 'malformedPem'
        | 'incompletePem'
        | 'unsupported'
        | 'tooLarge'
        | 'accessDenied'
        | 'unreadable'
        | 'unsafePermissions'
        | 'unresolved'
        | null;
    algorithm: string | null;
    fingerprint: string | null;
    links: KeyLink[];
}

export interface ImportResult {
    source: string;
    destination: string | null;
    fingerprint: string | null;
    id: string | null;
    status:
        | 'imported'
        | 'duplicate'
        | 'reused'
        | 'collision'
        | 'invalid'
        | 'unsupported'
        | 'unreadable'
        | 'unsafe'
        | 'failed'
        | 'changed'
        | 'unavailable';
}

export interface KeyFolder {
    path: string;
    missing: boolean;
}

export interface Inventory {
    revision: string;
    keys: KeyEntry[];
    partial: boolean;
    folders?: KeyFolder[];
}
