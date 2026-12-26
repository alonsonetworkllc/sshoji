import type { ChosenItem } from '@/app/files/types';
import { FileGlyph } from './file-glyph';

/** Chosen items under the folder that holds them, since a tree selection can span folders. */
export function ItemList({ items }: { items: ChosenItem[] }) {
    const folders = [...new Set(items.map(({ folder }) => folder))];

    return (
        <div className="item-list">
            {folders.map((folder) => (
                <section key={folder}>
                    <h3>
                        <code dir="ltr">{folder}</code>
                    </h3>
                    {/* WebKit drops the list role from lists without bullets. */}
                    <ul role="list" aria-label={folder}>
                        {items
                            .filter((item) => item.folder === folder)
                            .map(({ entry }) => (
                                <li key={entry.name} data-folder={entry.folder || undefined}>
                                    <FileGlyph entry={entry} />
                                    <code>{entry.name}</code>
                                </li>
                            ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}
