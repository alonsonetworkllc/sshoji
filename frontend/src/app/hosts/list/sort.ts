import type { Preferences } from '@/app/workspace/types';

interface Sortable {
    name: string;
    favorite: boolean;
    lastConnected: number | null;
}

const names = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Orders the list for display. Favorites stay first and hosts never connected to stay last, even when reversed. */
export function sortHosts<Row extends Sortable>(
    rows: Row[],
    { hostSort, sortReversed }: Pick<Preferences, 'hostSort' | 'sortReversed'>,
) {
    const direction = sortReversed ? -1 : 1;

    function compare(a: Row, b: Row) {
        if (hostSort === 'name') return names.compare(a.name, b.name) * direction;

        if (hostSort === 'config') return 0;

        if (a.lastConnected === null || b.lastConnected === null)
            return Number(a.lastConnected === null) - Number(b.lastConnected === null);

        return (b.lastConnected - a.lastConnected) * direction;
    }

    const ordered = [...rows];

    if (hostSort === 'config' && sortReversed) ordered.reverse();

    return ordered.sort((a, b) => Number(b.favorite) - Number(a.favorite) || compare(a, b));
}
