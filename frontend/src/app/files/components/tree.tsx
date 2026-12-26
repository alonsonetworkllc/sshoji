import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { registerDropTarget, usePointerDrag } from '@/app/files/drag';
import type { FileRow } from '@/app/files/rules';
import type { Pane } from '@/app/files/use-pane';
import { useLocalize } from '@/core/providers';
import { FileMenu } from './file-menu';
import { FileTreeRow } from './row';

interface Props {
    pane: Pane;
    label: string;
    disabled: boolean;
    destination: string | undefined;
    onDrop: (paths: string[], folder: string) => void;
    onCopy: () => void;
    onNewFolder: (folder: string) => void;
    onRename: () => void;
    onDelete: () => void;
    onFailure: (message: string) => void;
}

export function FileTree({ pane, label, disabled, destination, onDrop, ...menu }: Props) {
    const { t } = useLocalize();
    const { place, root, folders, rows, files, selected, active, expanded, select, toggle, enter } = pane;
    const [background, setBackground] = useState(false);
    const id = place?.id ?? '';
    const chosen = selected.map(({ path }) => path);

    const drag = usePointerDrag(disabled, ({ dataset: { path } }) => {
        if (!path) return;

        return { place: id, ids: chosen.includes(path) ? chosen : [path] };
    });

    function target(element: Element | null, folder: string) {
        registerDropTarget(
            element,
            ({ ids }) => onDrop(ids, folder),
            (item) => !disabled && item.place !== id,
        );
    }

    function rowAt({ target }: MouseEvent | KeyboardEvent) {
        const path = target instanceof Element && target.closest<HTMLElement>('[data-path]')?.dataset.path;

        return files.find((row) => row.path === path);
    }

    function onClick(event: MouseEvent) {
        const row = rowAt(event);

        if (!row) return;

        if (event.target instanceof Element && event.target.closest('.twist')) return toggle(row.path);

        select(row.path, event.shiftKey, event.metaKey || event.ctrlKey);
    }

    function onContextMenu(event: MouseEvent) {
        const row = rowAt(event);

        setBackground(!row);

        if (row && !chosen.includes(row.path)) select(row.path);
    }

    function onDoubleClick(event: MouseEvent) {
        const row = rowAt(event);

        if (!row?.entry.folder || (event.target instanceof Element && event.target.closest('.twist'))) return;

        enter(row.path);
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        const tree = event.currentTarget;
        const row = rowAt(event);
        const index = row ? files.indexOf(row) : -1;

        function move(next: FileRow | undefined) {
            if (!next) return;

            select(next.path, event.shiftKey);
            tree.querySelectorAll<HTMLElement>('[data-path]')[files.indexOf(next)]?.focus();
        }

        const open = !!row && expanded.includes(row.path);
        const remove = disabled || event.repeat || !selected.length ? undefined : menu.onDelete;

        const actions: Record<string, (() => void) | undefined> = {
            ArrowDown: () => move(files[index + 1]),
            ArrowUp: () => move(files[index - 1]),
            Home: () => move(files[0]),
            End: () => move(files.at(-1)),

            ArrowRight: () => {
                if (!row?.entry.folder) return;

                if (!open) return toggle(row.path);

                if (files[index + 1]?.level > row.level) move(files[index + 1]);
            },

            ArrowLeft: () => {
                if (!row) return;

                if (open) return toggle(row.path);

                move(files.slice(0, index).findLast(({ level }) => level < row.level));
            },

            Delete: remove,
            // The delete key of a Mac keyboard reports Backspace.
            Backspace: remove,

            Enter: row?.entry.folder
                ? () => {
                      enter(row.path);
                      tree.focus();
                  }
                : undefined,
        };

        const action = actions[event.key];

        if (!action) return;

        event.preventDefault();
        action();
    }

    return (
        <FileMenu pane={pane} destination={destination} background={background} disabled={disabled} {...menu}>
            <div
                role="tree"
                aria-label={label}
                aria-multiselectable="true"
                aria-busy={folders[root]?.loading}
                className="file-tree"
                tabIndex={files.length ? -1 : 0}
                ref={(element) => target(element, root)}
                {...drag}
                onClick={onClick}
                onContextMenu={onContextMenu}
                onDoubleClick={onDoubleClick}
                onKeyDown={onKeyDown}
            >
                {rows.map((row) =>
                    'note' in row ? (
                        <p
                            key={`${row.path}/`}
                            className="folder-note"
                            role={row.note === 'empty' ? undefined : 'alert'}
                            style={{ paddingInlineStart: `calc(${row.level} * var(--space-4) + var(--space-3))` }}
                        >
                            {t(row.note === 'empty' ? 'files.emptyFolder' : `files.errors.${row.note}`)}
                        </p>
                    ) : (
                        <FileTreeRow
                            key={row.path}
                            row={row}
                            open={expanded.includes(row.path)}
                            loading={!!folders[row.path]?.loading}
                            selected={chosen.includes(row.path)}
                            active={row === active}
                            target={target}
                        />
                    ),
                )}
            </div>
        </FileMenu>
    );
}
