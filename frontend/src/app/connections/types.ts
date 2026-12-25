import type { WorkspaceError } from '@/app/workspace/types';

export type PingOutcome =
    | { reachable: number }
    | 'unreachable'
    | 'timeout'
    | 'stale'
    | 'untrustedConfig'
    | 'ambiguousTarget'
    | 'conditionalConfig'
    | 'invalidTarget'
    | 'invalidPort'
    | 'proxied';

export type ConnectError = WorkspaceError | 'noTerminal' | 'terminalMissing';

export type ForwardFailure = 'portInUse' | 'authentication' | 'hostKey' | 'unreachable' | 'stopped' | 'failed';

export interface ForwardStatus {
    listenPort: number;
    state: 'starting' | 'running' | 'failed';
    reason: ForwardFailure | null;
}

export type Outcome =
    | 'success'
    | 'stale'
    | 'unsupported'
    | 'unsupportedOption'
    | 'untrustedConfig'
    | 'ambiguousTarget'
    | 'conditionalConfig'
    | 'missingUser'
    | 'invalidTarget'
    | 'invalidPort'
    | 'missingIdentity'
    | 'multipleIdentities'
    | 'unresolvedIdentity'
    | 'identityNotAssigned'
    | 'identityUnavailable'
    | 'identityUnprotected'
    | 'identityUnsupported'
    | 'missingKnownHosts'
    | 'unreachable'
    | 'timeout'
    | 'hostKey'
    | 'authentication'
    | 'failed'
    | { unsupportedDirective: string };
