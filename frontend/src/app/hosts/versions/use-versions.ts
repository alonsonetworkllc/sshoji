import { useEffect, useState } from 'react';
import { readVersions } from '@/app/hosts/api';
import type { SavedVersion } from '@/app/hosts/types';

/** Undefined while reading, null if the list could not be read. */
export function useVersions() {
    const [versions, setVersions] = useState<SavedVersion[] | null>();

    useEffect(() => {
        let active = true;

        void readVersions().then((result) => {
            if (active) setVersions(result);
        });

        return () => {
            active = false;
        };
    }, []);

    return versions;
}
