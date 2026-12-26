import type { EditorSession, HostBlock } from '@/app/hosts/types';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';

export function isPattern(alias: string) {
    return /[*?!]/.test(alias);
}

/** A block for exactly one real host, so it can be tested or deleted. */
export function isConcrete({ kind, aliases }: HostBlock) {
    return kind === 'host' && aliases.length === 1 && !isPattern(aliases[0]);
}

/** A session that starts at its review and has nothing to edit. */
export function reviewOnly(session: EditorSession) {
    return !!session.delete || !!session.restore;
}

/** Names each block by its content, so a block keeps its ID when the file is read again. */
export function blockIds(blocks: readonly HostBlock[]) {
    const seen = new Map<string, number>();

    return new Map(
        blocks.map((block) => {
            const source = JSON.stringify([block.file, block.kind, block.aliases]);
            const occurrence = seen.get(source) ?? 0;

            seen.set(source, occurrence + 1);

            return [block, `${source}:${occurrence}`];
        }),
    );
}

/** Keys a host uses without declaring them itself. */
export function inheritedKeys(mappings: MappedKey[] = [], declared: string[]) {
    return mappings.filter(({ link }) => link.origin !== 'explicit' && !declared.includes(link.declared));
}
