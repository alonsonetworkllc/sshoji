export interface Machine {
    id: string;
    file: string;
    alias: string;
    attached: boolean;
    description: string;
    icon: string;
    annotations: { number: number; text: string }[];
    groups: string[];
}

export interface Group {
    id: string;
    name: string;
}

export interface Workspace {
    machines: Machine[];
    groups: Group[];
}

export type WorkspaceError = 'unavailable' | 'invalid' | 'conflict' | 'stale' | 'failed';

export type WorkspaceAction =
    | ({ type: 'update_machine' } & Pick<Machine, 'id' | 'description' | 'icon' | 'groups'>)
    | { type: 'save_annotation'; id: string; number: number | null; text: string }
    | { type: 'delete_annotation'; id: string; number: number }
    | { type: 'save_group'; id: string | null; name: string }
    | { type: 'delete_group'; id: string }
    | { type: 'reassign_machine'; id: string; target: string };
