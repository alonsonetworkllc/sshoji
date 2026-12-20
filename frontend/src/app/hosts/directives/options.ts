import { catalog } from '@/app/hosts/directives/catalog';

export function directiveOptions(lines: { name: string }[], query: string) {
    const filter = query.trim().toLowerCase();
    const counts = new Map<string, number>();
    const rows = [];

    for (const [index, { name }] of lines.entries()) {
        const key = name.toLowerCase();

        if (!name || !key.includes(filter)) continue;

        const occurrence = (counts.get(key) ?? 0) + 1;

        counts.set(key, occurrence);

        const locked = key === 'include' || key === 'match';

        rows.push({ index, key, label: name, occurrence, locked, canRepeat: !locked && key !== 'host' });
    }

    for (const row of rows) {
        if (counts.get(row.key) !== 1) row.label += ` ${row.occurrence}`;
    }

    const available = catalog.filter((name) => name.toLowerCase().includes(filter) && !counts.has(name.toLowerCase()));

    return { rows, available };
}
