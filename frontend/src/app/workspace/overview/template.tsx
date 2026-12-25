import { Folder, KeyRound, PanelLeft, Server } from 'lucide-react';
import { useState } from 'react';
import { Files } from '@/app/files/template';
import { HostList } from '@/app/hosts/list/template';
import { GroupFilters } from '@/app/hosts/list/components/group-filters';
import { SidebarTabs } from '@/components/ui/tabs/tabs';
import { Hint } from '@/components/ui/tooltip/hint';
import { ImportResults } from '@/app/keys/import/template';
import { useImports } from '@/app/keys/import/use-imports';
import { KeyList } from '@/app/keys/list/template';
import { About } from '@/app/workspace/overview/components/about';
import { SettingsButton } from '@/app/workspace/settings/template';
import { useWorkspace } from '@/app/workspace/overview/use-workspace';
import { useLocalize } from '@/core/providers';
import './style.scss';

export function Workspace() {
    const { t } = useLocalize();

    const {
        hosts,
        inventory,
        refreshing,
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
    } = useWorkspace();

    const imports = useImports(refreshKeys);
    const [collapsed, setCollapsed] = useState(false);
    const toggleLabel = t(collapsed ? 'app.showSidebar' : 'app.hideSidebar');

    return (
        <main className="workspace">
            <SidebarTabs
                active={section}
                onSelect={navigate}
                collapsed={collapsed}
                sidebarToggle={
                    <Hint text={toggleLabel}>
                        <button
                            type="button"
                            aria-label={toggleLabel}
                            aria-expanded={!collapsed}
                            onClick={() => setCollapsed(!collapsed)}
                        >
                            <PanelLeft aria-hidden="true" />
                        </button>
                    </Hint>
                }
                label={t('app.workspace')}
                footer={
                    <div className="sidebar-footer">
                        <About version={version} />
                        <SettingsButton settings={hosts.settings} />
                    </div>
                }
                sections={[
                    {
                        value: 'hosts',
                        navigation: <GroupFilters hosts={hosts} editingKey={editingKey} onSelect={filterHosts} />,
                        label: t('hosts.title'),
                        icon: <Server aria-hidden="true" />,
                        content: (
                            <HostList
                                hosts={hosts}
                                mappings={mappings}
                                editingKey={editingKey}
                                inventory={inventory}
                                onOpenKey={openKey}
                                selectedBlock={selectedBlock}
                            />
                        ),
                        keepMounted: true,
                    },
                    {
                        value: 'keys',
                        navigation: (
                            <GroupFilters
                                hosts={hosts}
                                editingKey={editingKey}
                                keys={{ selected: activeGroup }}
                                onSelect={filterKeys}
                            />
                        ),
                        label: t('keys.title'),
                        icon: <KeyRound aria-hidden="true" />,
                        content: (
                            <KeyList
                                selectedPath={selectedPath}
                                onOpenHost={openHost}
                                activeGroup={activeGroup}
                                organization={hosts.organization}
                                refreshKeys={refreshKeys}
                                onImport={imports.choose}
                                importing={imports.choosing}
                                report={hosts.report}
                                inventory={hosts.loading ? undefined : inventory}
                                refreshing={refreshing}
                                onReload={hosts.reload}
                                onSaved={hosts.saved}
                                editing={!!hosts.session || hosts.organization.editing}
                                onEditingChange={setEditingKey}
                            />
                        ),
                        keepMounted: true,
                    },
                    {
                        value: 'files',
                        label: t('files.title'),
                        icon: <Folder aria-hidden="true" />,
                        content: filesOpened && (
                            <Files report={hosts.report} mappings={mappings} workspace={hosts.organization.workspace} />
                        ),
                        keepMounted: true,
                    },
                ]}
            />
            <ImportResults imports={imports} />
        </main>
    );
}
