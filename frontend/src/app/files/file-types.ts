import { fileExtensions, fileNames } from 'material-icon-theme/dist/material-icons.json';

// Kept as separate files, so the app loads only the icons it shows.
const urls = import.meta.glob<string>(
    ['/node_modules/material-icon-theme/icons/*.svg', '!/node_modules/material-icon-theme/icons/folder*.svg'],
    { eager: true, import: 'default', query: '?url&no-inline' },
);

const names = lowercase(fileNames);
const extensions = lowercase(fileExtensions);

function lowercase(icons: Record<string, string>) {
    return new Map(Object.entries(icons).map(([key, icon]) => [key.toLowerCase(), icon]));
}

function find(name: string) {
    const known = names.get(name);

    if (known) return known;

    // The longest ending wins, so `app.d.ts` is a type definition before it is TypeScript.
    for (let dot = name.indexOf('.'); dot >= 0; dot = name.indexOf('.', dot + 1)) {
        const icon = extensions.get(name.slice(dot + 1));

        if (icon) return icon;
    }
}

function url(icon: string) {
    const path = `/node_modules/material-icon-theme/icons/${icon}`;

    return urls[`${path}.svg`] ?? urls[`${path}.clone.svg`];
}

/** The icon for a known kind of file. A few need another drawing on a light background. */
export function fileIcon(name: string) {
    const icon = find(name.toLowerCase());
    const src = icon && url(icon);

    return src ? { src, light: url(`${icon}_light`) } : undefined;
}
