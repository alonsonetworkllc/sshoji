import { useCallback, useEffect, useMemo, useState } from 'react';
import { attempt } from '@logosdx/utils';
import { useHostList } from '@/app/hosts/list/use-host-list';
import type { HostBlock, HostReport } from '@/app/hosts/types';
import { readKeys } from '@/app/keys/api';
import type { Inventory, KeyEntry, KeyLink } from '@/app/keys/types';

export interface MappedKey {
    key: KeyEntry;
    link: KeyLink;
}

export type KeyMappings = Map<HostBlock, MappedKey[]>;

function indexKeys(report?: HostReport, inventory?: Inventory | null) {
    const mappings: KeyMappings = new Map();

    if (!report || !inventory || report.revision !== inventory.revision) return mappings;

    for (const key of inventory.keys) {
        for (const link of key.links) {
            const block = report.blocks[link.row];
            const links = mappings.get(block) ?? [];

            links.push({ key, link });
            mappings.set(block, links);
        }
    }

    return mappings;
}

export function useWorkspace() {
    const hosts = useHostList();
    const { report, loading } = hosts;
    const [editingKey, setEditingKey] = useState(false);
    const [keyVersion, setKeyVersion] = useState(0);

    const refreshKeys = useCallback(() => setKeyVersion((version) => version + 1), []);

    const [snapshot, setSnapshot] = useState<{ report: HostReport; inventory: Inventory | null }>();

    useEffect(() => {
        if (loading || !report) return;

        let active = true;

        void attempt(() => readKeys()).then(([result]) => {
            if (active) setSnapshot({ report, inventory: result ?? null });
        });

        return () => {
            active = false;
        };
    }, [report, loading, keyVersion]);

    const inventory = snapshot?.report === report ? snapshot?.inventory : undefined;
    const mappings = useMemo(() => indexKeys(report, inventory), [report, inventory]);

    return {
        hosts,
        inventory: !report && !loading ? null : inventory,
        mappings,
        editingKey,
        setEditingKey,
        refreshKeys,
    };
}
