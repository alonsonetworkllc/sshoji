import Joi from 'joi';
import { FileKey, LockKeyhole } from 'lucide-react';
import type { KeyEntry } from './types';

export function keyGlyph(kind: KeyEntry['kind']) {
    return kind === 'private' ? LockKeyhole : FileKey;
}

/** An unresolved reference can share its path with a real key. */
export function keyId({ status, path }: Pick<KeyEntry, 'status' | 'path'>) {
    return `${status === 'unresolved'}:${path}`;
}

const folderPrefix = 'folder:';

/** A folder as a sidebar filter, which otherwise holds a group ID. */
export function folderFilter(path: string) {
    return folderPrefix + path;
}

/** The folder a sidebar filter names, if it names one. */
export function filteredFolder(filter = '') {
    return filter.startsWith(folderPrefix) ? filter.slice(folderPrefix.length) : undefined;
}

export function inFolder(folder: string, path: string) {
    const base = folder.replace(/[/\\]$/, '');

    return path.startsWith(base) && /[/\\]/.test(path.charAt(base.length));
}

export function literalIdentity(path: string) {
    if (/[%*?\p{Cc}\u2028\u2029]|\$\{|PRIVATE KEY-----/u.test(path)) return false;

    return path.length * 3 <= 4096 || new TextEncoder().encode(path).length <= 4096;
}

export const fileName = Joi.string()
    .required()
    .pattern(/^(?!\.{1,2}$)(?=.*\S)[^/\\]+$/)
    .messages({ '*': 'keys.basename' });
