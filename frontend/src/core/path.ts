export function baseName(path: string) {
    return path.split(/[/\\]/).pop() || path;
}
