import type { Outcome } from '@/app/connections/types';

export type InstallFailure =
    | 'expired'
    | 'key'
    | 'commands'
    | 'notAllowed'
    | 'already'
    | 'noHome'
    | 'unsafe'
    | 'linked'
    | 'unwritable'
    | 'lost'
    | 'failed';

export type InstallProblem = { connection: Outcome } | { install: InstallFailure };

/** A user of the server. */
export interface Account {
    name: string;
    home: string;
    login: boolean;
    /** The user sshoji signed in as. */
    current: boolean;
    installable: boolean;
}

export interface OpenedInstall {
    id: string;
    accounts: Account[];
}

export interface InstallReview {
    server: string;
    address: string;
    user: string;
    file: string;
    algorithm: string;
    fingerprint: string;
    comment: string;
    sudo: boolean;
    /** The user's file already has this key. */
    installed: boolean;
}

export interface InstallTarget {
    revision: string;
    row: number;
    /** The listed key to install. */
    path: string;
}
