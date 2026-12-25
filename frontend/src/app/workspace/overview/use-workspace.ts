import { useCallback, useEffect, useMemo, useState } from 'react';
import { attempt } from '@logosdx/utils';
import { getVersion } from '@tauri-apps/api/app';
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
    const [editingKey, setEditingKey] = useState(false);
    const hosts = useHostList(editingKey);
    const { report, loading } = hosts;
    const [section, setSection] = useState('hosts');
    const [filesOpened, setFilesOpened] = useState(false);
    const [selectedPath, setSelectedPath] = useState<string>();
    const [selectedBlock, setSelectedBlock] = useState<HostBlock>();
    const [keyGroup, setKeyGroup] = useState('');
    const [version, setVersion] = useState<string>();
    const groups = hosts.organization.workspace?.groups;

    const activeGroup =
        keyGroup === 'ungrouped' || groups?.some((item) => item.id === keyGroup && item.keys !== false) ? keyGroup : '';

    const [keyVersion, setKeyVersion] = useState(0);

    const refreshKeys = useCallback(() => setKeyVersion((version) => version + 1), []);

    useEffect(() => {
        void attempt(() => getVersion()).then(([value]) => {
            if (typeof value === 'string') setVersion(value);
        });
    }, []);

    function navigate(next: string) {
        setSection(next);
        setFilesOpened(filesOpened || next === 'files');
        setSelectedPath(undefined);
        setSelectedBlock(undefined);
    }

    // Choosing a group ends the link's request, or showing its row again would reselect it.
    function filterHosts(group: string) {
        hosts.organization.setFilter(group);
        setSelectedBlock(undefined);
    }

    function filterKeys(group: string) {
        setKeyGroup(group);
        setSelectedPath(undefined);
    }

    function openKey(path: string) {
        setSection('keys');
        setKeyGroup('');
        setSelectedPath(path);
        setSelectedBlock(undefined);
    }

    function openHost(block: HostBlock) {
        setSection('hosts');
        hosts.organization.setFilter('');
        setSelectedBlock(block);
        setSelectedPath(undefined);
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

    return {
        hosts,
        inventory: !report && !loading ? null : inventory,
        refreshing: snapshot?.report !== report,
        mappings,
        editingKey,
        setEditingKey,
        refreshKeys,
        section,
        filesOpened,
        navigate,
        openKey,
        openHost,
        selectedPath,
        selectedBlock,
        activeGroup,
        filterHosts,
        filterKeys,
        version,
    };
}
