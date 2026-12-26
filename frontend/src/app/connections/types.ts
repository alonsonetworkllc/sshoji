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

export type ForwardTest =
    | 'success'
    | 'refused'
    | 'unknownName'
    | 'noAnswer'
    | 'forbidden'
    | 'authentication'
    | 'hostKey'
    | 'unreachable'
    | 'stale'
    | 'failed';

export interface ForwardStatus {
    listenPort: number;
    state: 'starting' | 'running' | 'failed';
    reason: ForwardFailure | null;
}

/** A key that a server presented or that known_hosts holds for it. */
export interface ServerKey {
    address: string;
    algorithm: string;
    fingerprint: string;
}

/** The key a server presented, and the different ones known_hosts holds for its address. */
export interface ChangedKey extends ServerKey {
    saved: ServerKey[];
}

/** What the user must decide before sshoji can go on. */
export type Question = { unknownHost: ServerKey } | { changedHostKey: ChangedKey } | { lockedIdentity: string };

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
    | 'missingSshFolder'
    | 'unreachable'
    | 'timeout'
    | 'hostKey'
    | 'authentication'
    | 'forwardingDenied'
    | 'jumpLoop'
    | 'failed'
    | { unsupportedDirective: string }
    | { jump: { server: string; problem: Outcome } }
    | Question;
