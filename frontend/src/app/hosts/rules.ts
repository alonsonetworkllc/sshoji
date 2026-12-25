import type { HostBlock } from '@/app/hosts/types';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';

export function isPattern(alias: string) {
    return /[*?!]/.test(alias);
}

/** A block for exactly one real host, so it can be tested or deleted. */
export function isConcrete({ kind, aliases }: HostBlock) {
    return kind === 'host' && aliases.length === 1 && !isPattern(aliases[0]);
}

/** Keys a host uses without declaring them itself. */
export function inheritedKeys(mappings: MappedKey[] = [], declared: string[]) {
    return mappings.filter(({ link }) => link.origin !== 'explicit' && !declared.includes(link.declared));
}
