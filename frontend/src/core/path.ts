export function baseName(path: string) {
    return path.split(/[/\\]/).pop() || path;
}

/** Returns an empty string when the path names no folder. */
export function folderName(path: string) {
    const slash = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));

    return slash === 0 ? path[0] : path.slice(0, Math.max(slash, 0));
}
