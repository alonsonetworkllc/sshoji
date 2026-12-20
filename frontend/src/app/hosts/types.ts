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

export type EditReason =
    | 'pattern'
    | 'shared'
    | 'conditional'
    | 'repeated'
    | 'ambiguous'
    | 'incomplete'
    | 'unsafe'
    | 'platform';

export type EditError =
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
    | 'noChanges'
    | 'limit'
    | 'failed';

export interface HostDraft {
    alias: string;
    destination: string;
    user: string;
    port: string;
    identities: string[];
}

export interface EditorSession {
    revision: string;
    target: string | null;
    draft: HostDraft;
}

export interface HostPreview extends Source {
    id: string;
    diff: { kind: 'remove' | 'add'; line: number; text: string }[];
    earlier: string[];
}

export interface SaveResult {
    backup: string | null;
    report: HostReport;
}
