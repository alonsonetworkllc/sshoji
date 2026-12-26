import { catalog } from '@/app/hosts/directives/catalog';
import { apple } from '@/core/platform';

// Only Apple's ssh knows UseKeychain. Any other refuses a configuration that has it.
const addable = apple ? catalog : catalog.filter((name) => name !== 'UseKeychain');

const common = { hostname: true, user: true, port: true, identityfile: true };

/** Preserve source order. Outside the sheet, omit settings already shown in dedicated fields. */
export function configured(lines: { name: string }[], sheet?: { filter: string; showHeader: boolean }) {
    const counts = new Map<string, number>();
    const rows = [];

    for (const [index, { name }] of lines.entries()) {
        const key = name.toLowerCase();

        if (!name || (sheet && !key.includes(sheet.filter))) continue;

        const occurrence = (counts.get(key) ?? 0) + 1;

        counts.set(key, occurrence);

        if (key === 'host' && !sheet?.showHeader) continue;

        if (!sheet && (key === 'identityfile' || (occurrence === 1 && Object.hasOwn(common, key)))) continue;

        const locked = key === 'include' || key === 'match';

        rows.push({ index, key, label: name, occurrence, locked, canRepeat: !locked && key !== 'host' });
    }

    for (const row of rows) {
        if (counts.get(row.key) !== 1) row.label += ` ${row.occurrence}`;
    }

    return { rows, counts };
}

export function directiveOptions(lines: { name: string }[], query: string, showHeader: boolean) {
    const filter = query.trim().toLowerCase();
    const { rows, counts } = configured(lines, { filter, showHeader });

    const available = addable.filter((name) => {
        const key = name.toLowerCase();

        return key.includes(filter) && !counts.has(key);
    });

    return { rows, available };
}
