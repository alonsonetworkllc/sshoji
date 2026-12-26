interface Source {
    file: string;
    line: number;
}

export interface Setting extends Source {
    name: 'HostName' | 'User' | 'Port' | 'IdentityFile';
    value: string;
}

export interface HostBlock extends Source {
    readOnly: EditReason | null;
    kind: 'global' | 'host' | 'match';
    aliases: string[];
    conditions: string[];
    settings: Setting[];
    directives?: (Source & { name: string; value: string | null })[];
}

interface Diagnostic extends Source {
    code: 'outside' | 'unreadable' | 'cycle' | 'limit' | 'malformed' | 'unsupported';
}

export interface HostReport {
    revision: string;
    createReason: EditReason | null;
    status: 'ready' | 'empty' | 'missing' | 'unreadable' | 'malformed';
    blocks: HostBlock[];
    diagnostics: Diagnostic[];
}

export type EditReason = 'conditional' | 'ambiguous' | 'incomplete' | 'unsafe' | 'platform';

export type EditError =
    | 'invalidBlock'
    | 'invalidAlias'
    | 'invalidDestination'
    | 'invalidUser'
    | 'invalidPort'
    | 'invalidIdentity'
    | 'collision'
    | 'readOnly'
    | 'stale'
    | 'unsafe'
    | 'writeFailed'
    | 'workspaceUnavailable'
    | 'noChanges'
    | 'limit'
    | 'backupUnavailable'
    | 'incomplete'
    | 'failed';

export interface HostDraft {
    alias: string;
    destination: string;
    user: string;
    port: string;
    identities: string[];
}

export interface BlockRequest {
    revision: string;
    row: number | null;
    draft?: HostDraft;
    text?: string;
}

export interface EditorSession extends BlockRequest {
    /** The rows of one file to remove. */
    delete?: number[];
    /** Block IDs of hosts in other files, to review once this file is saved. */
    deleteNext?: string[];
    /** The saved version to put back. */
    restore?: number;
    draft: HostDraft;
    source?: Source & { repeated: boolean };
}

export interface BlockView {
    text: string;
    draft: HostDraft;
}

export interface HostPreview extends Source {
    id: string;
    diff: { kind: 'remove' | 'add'; line: number; text: string }[];
    earlier: string[];
    changed?: boolean;
    removesFile?: boolean;
}

/** The state of a file before one save. */
export interface SavedVersion {
    id: number;
    file: string;
    alias: string;
    change: 'add' | 'edit' | 'rename' | 'delete' | 'restore';
    savedAt: number;
}

export type ReviewMode = 'edit' | 'delete' | 'restore';

export interface SaveResult {
    version: number;
    backup: string | null;
    workspacePending: boolean;
    report: HostReport;
}
