interface Source {
    file: string;
    line: number;
}

export interface Setting extends Source {
    name: 'HostName' | 'User' | 'Port' | 'IdentityFile';
    value: string;
}

export interface HostBlock extends Source {
    kind: 'global' | 'host' | 'match';
    aliases: string[];
    conditions: string[];
    settings: Setting[];
}

interface Diagnostic extends Source {
    code: 'outside' | 'unreadable' | 'cycle' | 'limit' | 'malformed' | 'unsupported';
}

export interface HostReport {
    status: 'ready' | 'empty' | 'missing' | 'unreadable' | 'malformed';
    blocks: HostBlock[];
    diagnostics: Diagnostic[];
}
