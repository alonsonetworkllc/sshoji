import { useCallback, useEffect, useMemo, useState } from 'react';
import { attempt } from '@logosdx/utils';
import { getVersion } from '@tauri-apps/api/app';
import { useHostList } from '@/app/hosts/list/use-host-list';
import { blockIds } from '@/app/hosts/rules';
import type { HostBlock, HostReport } from '@/app/hosts/types';
import { readKeys } from '@/app/keys/api';
import { filteredFolder, keyId } from '@/app/keys/rules';
import type { Inventory, KeyEntry, KeyLink } from '@/app/keys/types';
import { usePlaces } from '@/app/workspace/overview/use-places';
import type { Machine } from '@/app/workspace/types';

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
    const [editingKey, setEditingKey] = useState(false);
    const { place, visit, back, forward } = usePlaces();
    const { keyGroup } = place;
    const hosts = useHostList(editingKey, place.hostGroup);
    const { report, loading } = hosts;
    const [filesOpened, setFilesOpened] = useState(false);
    const [version, setVersion] = useState<string>();
    const groups = hosts.organization.workspace?.groups;

    const [keyVersion, setKeyVersion] = useState(0);

    const refreshKeys = useCallback(() => setKeyVersion((version) => version + 1), []);

    useEffect(() => {
        void attempt(() => getVersion()).then(([value]) => {
            if (typeof value === 'string') setVersion(value);
        });
    }, []);

    function navigate(next: string) {
        visit({ section: next });
        setFilesOpened(filesOpened || next === 'files');
    }

    function openKey(path: string) {
        const entries = inventory?.keys.filter((entry) => entry.path === path) ?? [];
        const entry = entries.find(({ status }) => status !== 'unresolved') ?? entries[0];

        visit({ section: 'keys', keyGroup: '', key: entry && keyId(entry), linked: true });
    }

    function openHost(block: HostBlock) {
        const host = blockIds(hosts.organization.blocks).get(block);

        visit({ section: 'hosts', hostGroup: '', host, linked: true });
    }

    function openMachine({ file, alias }: Machine) {
        const block = hosts.organization.blocks.find((item) => item.file === file && item.aliases.includes(alias));

        if (block) openHost(block);
    }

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

    // The last keys stay listed while the next ones load, so a search or selection survives.
    const inventory = snapshot?.inventory;
    const mappings = useMemo(() => indexKeys(report, inventory), [report, inventory]);

    const keyFilterExists =
        keyGroup === 'ungrouped' ||
        groups?.some((item) => item.id === keyGroup && item.keys !== false) ||
        inventory?.folders?.some(({ path }) => path === filteredFolder(keyGroup));

    const activeGroup = keyFilterExists ? keyGroup : '';

    return {
        hosts,
        inventory: !report && !loading ? null : inventory,
        refreshing: snapshot?.report !== report,
        mappings,
        editingKey,
        setEditingKey,
        refreshKeys,
        place,
        visit,
        back,
        forward,
        filesOpened,
        navigate,
        openKey,
        openHost,
        openMachine,
        activeGroup,
        version,
    };
}
