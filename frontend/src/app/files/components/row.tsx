import { ChevronRight, CornerUpRight, File, FileQuestionMark, Folder, FolderSymlink } from 'lucide-react';
import { formatDate, formatSize, modeOf, type FileRow } from '@/app/files/rules';
import type { FileEntry } from '@/app/files/types';
import { useLocalize } from '@/core/providers';

interface Props {
    row: FileRow;
    open: boolean;
    loading: boolean;
    selected: boolean;
    active: boolean;
    target: (element: Element | null, folder: string) => void;
}

function glyph({ kind, folder }: FileEntry) {
    if (kind === 'link') return folder ? FolderSymlink : CornerUpRight;

    if (kind === 'other') return FileQuestionMark;

    return folder ? Folder : File;
}

export function FileTreeRow({ row: { path, level, entry }, open, loading, selected, active, target }: Props) {
    const { locale } = useLocalize();
    const { name, folder, size, modified } = entry;
    const Icon = glyph(entry);

    return (
        <button
            type="button"
            role="treeitem"
            className="file-row"
            data-path={path}
            data-folder={folder || undefined}
            aria-label={name}
            aria-level={level}
            aria-expanded={folder ? open : undefined}
            aria-selected={selected}
            aria-busy={loading}
            tabIndex={active ? 0 : -1}
            ref={folder ? (element) => target(element, path) : undefined}
            style={{ paddingInlineStart: `calc(${level - 1} * var(--space-4) + var(--space-1))` }}
        >
            <span className="twist" data-no-drag="">
                {folder && <ChevronRight aria-hidden="true" />}
            </span>
            <Icon aria-hidden="true" className="glyph" />
            <span className="name">{name}</span>
            <span className="modified">{formatDate(modified, locale)}</span>
            <span className="mode">{modeOf(entry)}</span>
            <span className="size">{!folder && formatSize(size, locale)}</span>
        </button>
    );
}
