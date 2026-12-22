import { GroupFilters as SidebarGroups } from '@/app/workspace/groups/template';
import { useLocalize } from '@/core/providers';
import type { useHostList } from '@/app/hosts/list/use-host-list';

interface Props {
    hosts: ReturnType<typeof useHostList>;
    editingKey?: boolean;
    keys?: { selected: string; onSelect: (id: string) => void };
}

export function GroupFilters({ hosts, editingKey, keys }: Props) {
    const { t } = useLocalize();
    const { workspace, index, setFilter, editing, manage, change, saving, error } = hosts.organization;

    if (!workspace) return null;

    return (
        <>
            <SidebarGroups
                workspace={workspace}
                kind={keys ? 'key' : 'host'}
                selected={keys?.selected ?? index.group}
                onSelect={keys?.onSelect ?? setFilter}
                onChange={change}
                disabled={saving || hosts.loading || !!editingKey || !!hosts.session || editing}
                saving={saving}
                error={error}
                onDetached={!keys && index.detached > 0 ? () => manage(true) : undefined}
            />
            {error && <small role="alert">{t(`organize.errors.${error}`)}</small>}
        </>
    );
}
