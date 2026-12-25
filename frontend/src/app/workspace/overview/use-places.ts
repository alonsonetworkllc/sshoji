import { useCallback, useState } from 'react';

/** What the window shows. Host and key hold row IDs, and are unset while the first row shows by default. */
export interface Place {
    section: string;
    hostGroup: string;
    host?: string;
    keyGroup: string;
    key?: string;
    /** A link opened this place, so its row is revealed even when a search hides it. */
    linked?: boolean;
}

const fields = ['section', 'hostGroup', 'host', 'keyGroup', 'key'] as const;

/** The places the user visited. They last until the app closes. */
export function usePlaces() {
    const [{ visited, index }, setPlaces] = useState<{ visited: Place[]; index: number }>({
        visited: [{ section: 'hosts', hostGroup: '', keyGroup: '' }],
        index: 0,
    });

    const visit = useCallback((change: Partial<Place>, replace = false) => {
        setPlaces((current) => {
            const { visited, index } = current;
            const next: Place = { ...visited[index], linked: false, ...change };

            if (!next.linked && fields.every((field) => next[field] === visited[index][field])) return current;

            const kept = visited.slice(0, replace ? index : index + 1);

            return { visited: [...kept, next], index: kept.length };
        });
    }, []);

    function step(by: 1 | -1) {
        setPlaces((current) => {
            const index = current.index + by;

            return current.visited[index] ? { ...current, index } : current;
        });
    }

    return {
        place: visited[index],
        visit,
        back: index > 0 ? () => step(-1) : undefined,
        forward: index < visited.length - 1 ? () => step(1) : undefined,
    };
}
