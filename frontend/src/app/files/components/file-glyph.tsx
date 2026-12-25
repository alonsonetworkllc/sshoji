import { CornerUpRight, File, FileQuestionMark, Folder, FolderSymlink } from 'lucide-react';
import { fileIcon } from '@/app/files/file-types';
import type { FileEntry } from '@/app/files/types';

function glyph({ kind, folder }: FileEntry) {
    if (kind === 'link') return folder ? FolderSymlink : CornerUpRight;

    if (kind === 'other') return FileQuestionMark;

    return folder ? Folder : File;
}

export function FileGlyph({ entry }: { entry: FileEntry }) {
    const known = entry.kind === 'file' && fileIcon(entry.name);

    if (known)
        return (
            <picture className="glyph">
                {known.light && <source media="(prefers-color-scheme: light)" srcSet={known.light} />}
                <img src={known.src} alt="" loading="lazy" draggable={false} />
            </picture>
        );

    const Icon = glyph(entry);

    return <Icon aria-hidden="true" className="glyph" />;
}
