import { useRef, useState } from 'react';
import type { Outcome } from '@/app/connections/types';
import { closeLocation, listFolder, openLocation } from '@/app/files/api';
import { childPath, isInside, treeRows, type FileRow, type Folders } from '@/app/files/rules';
import type { FileEntry, FileError, Location, PlaceRequest } from '@/app/files/types';
import { isConcrete } from '@/app/hosts/rules';
import type { HostReport } from '@/app/hosts/types';

export interface Place {
    id: string;
    /** Empty for this device. */
    alias?: string;
}

const stale: { problem: Outcome } = { problem: 'stale' };
const nothing = { selected: [], active: undefined, anchor: undefined };

function contents(result: FileEntry[] | FileError) {
    return typeof result === 'string' ? { error: result } : { entries: result };
}

export type Pane = ReturnType<typeof usePane>;

export function usePane(report: HostReport | undefined, refreshKeys: () => void) {
    const [place, setPlace] = useState<Place>();
    const [key, setKey] = useState<string | null>(null);
    const [location, setLocation] = useState<Location>();
    const [problem, setProblem] = useState<Outcome | 'closed'>();
    const [root, setRoot] = useState('');
    const [folders, setFolders] = useState<Folders>({});
    const [expanded, setExpanded] = useState<string[]>([]);
    const [choice, setChoice] = useState<{ selected: string[]; active?: string; anchor?: string }>(nothing);
    const generation = useRef(0);

    const rows = treeRows(folders, expanded, root);
    const files = rows.filter((row): row is FileRow => 'entry' in row);
    const selected = files.filter(({ path }) => choice.selected.includes(path));
    const active = files.find(({ path }) => path === choice.active) ?? files[0];

    async function load(id: string, path: string) {
        const current = generation.current;

        setFolders((previous) => ({ ...previous, [path]: { ...previous[path], loading: true } }));

        const result = await listFolder(id, path);

        if (current !== generation.current) return;

        if (result === 'closed') setProblem('closed');

        setFolders((previous) => ({ ...previous, [path]: contents(result) }));
    }

    function request({ alias }: Place, key: string | null): PlaceRequest | undefined {
        if (!alias) return { kind: 'local' };

        const row = report?.blocks.findIndex((block) => isConcrete(block) && block.aliases[0] === alias) ?? -1;

        return report && row >= 0 ? { kind: 'host', revision: report.revision, row, path: key } : undefined;
    }

    async function open(next: Place, path: string | null = null) {
        const current = ++generation.current;
        const resume = next.id === place?.id;

        if (location) void closeLocation(location.id);

        setPlace(next);
        setKey(path);
        setLocation(undefined);
        setProblem(undefined);
        setFolders({});
        setChoice(nothing);

        if (!resume) setExpanded([]);

        const target = request(next, path);
        const result = target ? await openLocation(target) : stale;

        if (current !== generation.current) {
            if ('location' in result) void closeLocation(result.location.id);

            return;
        }

        if ('problem' in result) return setProblem(result.problem);

        const { id, home } = result.location;
        const start = (resume && root) || home;

        setLocation(result.location);
        setRoot(start);
        void load(id, start);

        if (resume) expanded.forEach((path) => void load(id, path));
    }

    /** Reads the loaded folders again, or only those at and below one folder. */
    function reload(within = '/') {
        if (!location) return;

        [root, ...expanded]
            .filter((path) => folders[path] && (path === within || isInside(path, within)))
            .forEach((path) => void load(location.id, path));
    }

    function enter(path: string) {
        if (!location) return;

        setRoot(path);
        setChoice(nothing);
        void load(location.id, path);
    }

    function toggle(path: string) {
        if (expanded.includes(path)) return setExpanded(expanded.filter((folder) => folder !== path));

        setExpanded([...expanded, path]);

        if (location) void load(location.id, path);
    }

    /** Reads a folder after an item in it got a name, and selects that item. */
    function showItem(folder: string, name: string) {
        const path = childPath(folder, name);

        setChoice({ selected: [path], active: path, anchor: path });

        if (!place?.alias) refreshKeys();

        if (folder === root || expanded.includes(folder)) reload(folder);
        else toggle(folder);
    }

    function select(path: string, shift = false, add = false) {
        const paths = files.map((row) => row.path);
        const kept = selected.map((row) => row.path);

        if (shift) {
            const anchor = choice.anchor ?? active?.path ?? path;
            const [from, to] = [paths.indexOf(anchor), paths.indexOf(path)].sort((a, b) => a - b);

            return setChoice({ selected: paths.slice(Math.max(from, 0), to + 1), active: path, anchor });
        }

        const next = kept.includes(path) ? kept.filter((item) => item !== path) : [...kept, path];

        setChoice({ selected: add ? next : [path], active: path, anchor: path });
    }

    return {
        place,
        key,
        location,
        problem,
        root,
        folders,
        expanded,
        rows,
        files,
        selected,
        active,
        opening: !!place && !location && !problem,
        open,
        reload,
        enter,
        toggle,
        showItem,
        select,
    };
}
