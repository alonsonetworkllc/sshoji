import type { FileEntry, FileError } from '@/app/files/types';

export interface Folder {
    entries?: FileEntry[];
    error?: FileError;
    loading?: boolean;
}

export type Folders = Record<string, Folder>;

export interface FileRow {
    path: string;
    level: number;
    entry: FileEntry;
}

/** Stands in for the contents of a folder that is empty or could not be read. */
export interface FolderNote {
    path: string;
    level: number;
    note: 'empty' | FileError;
}

export function childPath(folder: string, name: string) {
    return folder.endsWith('/') ? folder + name : `${folder}/${name}`;
}

export function isInside(path: string, folder: string) {
    return path.startsWith(childPath(folder, ''));
}

export function treeRows(folders: Folders, expanded: string[], folder: string, level = 1): (FileRow | FolderNote)[] {
    const { entries, error } = folders[folder] ?? {};

    if (error) return [{ path: folder, level, note: error }];

    if (entries?.length === 0) return [{ path: folder, level, note: 'empty' }];

    return (entries ?? []).flatMap((entry) => {
        const path = childPath(folder, entry.name);
        const row = { path, level, entry };

        return entry.folder && expanded.includes(path) ? [row, ...treeRows(folders, expanded, path, level + 1)] : [row];
    });
}

/** Copying a folder brings its contents, so leave out anything already inside a chosen folder. */
export function outermost(paths: string[]) {
    return paths.filter((path) => !paths.some((folder) => isInside(path, folder)));
}

export function pathSteps(path: string) {
    const names = path.split('/').filter(Boolean);

    return [
        { name: '/', path: '/' },
        ...names.map((name, index) => ({ name, path: `/${names.slice(0, index + 1).join('/')}` })),
    ];
}

const kinds = { file: '-', folder: 'd', link: 'l', other: '?' };

export function modeOf({ kind, permissions }: FileEntry) {
    return kinds[kind] + permissions;
}

const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'];

export function formatSize(bytes: number, locale: string) {
    const step = Math.min(Math.floor(Math.log10(Math.max(bytes, 1)) / 3), units.length - 1);

    return new Intl.NumberFormat(locale, {
        style: 'unit',
        unit: units[step],
        unitDisplay: step ? 'short' : 'long',
        maximumFractionDigits: 1,
    }).format(bytes / 1000 ** step);
}

export function formatDate(seconds: number | null, locale: string) {
    if (seconds === null) return '';

    return new Date(seconds * 1000).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}
