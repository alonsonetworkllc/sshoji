export interface Machine {
    id: string;
    file: string;
    alias: string;
    attached: boolean;
    description: string;
    icon: string;
    color?: string;
    annotations: { number: number; text: string }[];
    groups: string[];
}

export interface Group {
    id: string;
    name: string;
    color?: string;
    icon?: string;
    hosts?: boolean;
    keys?: boolean;
}

export interface KeyMetadata {
    path: string;
    icon: string;
    color?: string;
    groups: string[];
}

export interface Workspace {
    machines: Machine[];
    groups: Group[];
    keys?: KeyMetadata[];
}

export type WorkspaceError = 'unavailable' | 'invalid' | 'conflict' | 'stale' | 'failed';

export type WorkspaceAction =
    | ({ type: 'update_machine' } & Pick<Machine, 'id' | 'description' | 'icon' | 'color' | 'groups'>)
    | { type: 'save_annotation'; id: string; number: number | null; text: string }
    | { type: 'delete_annotation'; id: string; number: number }
    | ({ type: 'save_group'; id: string | null; name: string } & Pick<Group, 'color' | 'icon' | 'hosts' | 'keys'>)
    | ({ type: 'update_key' } & KeyMetadata)
    | { type: 'add_group_items'; group: string; kind: 'host' | 'key'; ids: string[] }
    | { type: 'delete_group'; id: string }
    | { type: 'reassign_machine'; id: string; target: string };
