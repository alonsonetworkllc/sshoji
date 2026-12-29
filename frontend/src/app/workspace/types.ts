export interface Forward {
    listenPort: number;
    targetHost: string;
    targetPort: number;
    label: string;
    openToNetwork: boolean;
    favorite: boolean;
}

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
    favorite: boolean;
    /** Unix seconds of the last Connect. */
    lastConnected: number | null;
    forwards: Forward[];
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

export type Terminal =
    | 'warp'
    | 'iterm'
    | 'terminal'
    | 'system'
    | 'gnomeTerminal'
    | 'gnomeConsole'
    | 'ptyxis'
    | 'konsole'
    | 'ghostty'
    | 'kitty'
    | 'alacritty'
    | 'wezterm'
    | 'xterm';

export type HostSort = 'config' | 'name' | 'lastConnected';

export type Theme = 'system' | 'light' | 'dark';

export interface Preferences {
    terminal: Terminal | null;
    hostSort: HostSort;
    sortReversed: boolean;
    theme: Theme;
    /** The chosen interface language. Null follows the system. */
    language: string | null;
}

export interface Settings extends Preferences {
    /** The installed terminals sshoji can open. */
    terminals: Terminal[];
    /** Whether nothing was ever saved. */
    firstStart: boolean;
}

export type ItemKind = 'host' | 'key';

/** A host or key as its context menu needs it. */
export interface OrganizedItem {
    /** The machine ID or key path. Empty for a host that cannot be organized. */
    id: string;
    copy?: string;
    icon: string;
    groups: string[];
    removable: boolean;
}

export type WorkspaceError = 'unavailable' | 'invalid' | 'conflict' | 'stale' | 'failed';

export type WorkspaceAction =
    | ({ type: 'update_machine' } & Pick<Machine, 'id' | 'description' | 'icon' | 'color' | 'groups'>)
    | { type: 'save_annotation'; id: string; number: number | null; text: string }
    | { type: 'delete_annotation'; id: string; number: number }
    | ({ type: 'save_group'; id: string | null; name: string } & Pick<Group, 'color' | 'icon' | 'hosts' | 'keys'>)
    | ({ type: 'update_key' } & KeyMetadata)
    | { type: 'add_group_items' | 'remove_group_items'; group: string; kind: ItemKind; ids: string[] }
    | { type: 'set_icon'; kind: ItemKind; ids: string[]; icon: string }
    | { type: 'delete_group'; id: string }
    | { type: 'reassign_machine'; id: string; target: string }
    | { type: 'delete_machine'; id: string }
    | { type: 'set_favorite'; ids: string[]; favorite: boolean }
    | { type: 'connect_hosts'; ids: string[] }
    | ({ type: 'save_forward'; id: string; previousPort: number | null } & Omit<Forward, 'favorite'>)
    | { type: 'delete_forward'; id: string; listenPort: number }
    | ({ type: 'set_forward_favorite' } & Pick<Forward, 'listenPort' | 'favorite'>);
