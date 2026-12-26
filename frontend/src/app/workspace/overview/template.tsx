import { Folder, KeyRound, PanelLeft, Server } from 'lucide-react';
import { useState } from 'react';
import { ForwardsButton } from '@/app/connections/forwards/components/forwards-button';
import { Files } from '@/app/files/template';
import { SavedNotice } from '@/app/hosts/list/components/saved-notice';
import { HostList } from '@/app/hosts/list/template';
import { GroupFilters } from '@/app/hosts/list/components/group-filters';
import { SidebarTabs } from '@/components/ui/tabs/tabs';
import { Hint } from '@/components/ui/tooltip/hint';
import { KeyFolders } from '@/app/keys/folders/template';
import { ImportResults } from '@/app/keys/import/template';
import { useImports } from '@/app/keys/import/use-imports';
import { KeyList } from '@/app/keys/list/template';
import { About } from '@/app/workspace/overview/components/about';
import { PlaceButtons } from '@/app/workspace/overview/components/place-buttons';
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
    } = useWorkspace();

    const imports = useImports(refreshKeys);
    const [collapsed, setCollapsed] = useState(false);
    const toggleLabel = t(collapsed ? 'app.showSidebar' : 'app.hideSidebar');
    const linked = place.linked ? place : undefined;
    const { editing, saving, local, error, change } = hosts.organization;
    // Leaving would discard unsaved edits.
    const locked = !!hosts.session || editing || editingKey;
    const navigation = <PlaceButtons back={back} forward={forward} disabled={locked || saving} />;

    const forwards = (
        <ForwardsButton
            local={local}
            statuses={hosts.forwards}
            error={error}
            change={change}
            locked={locked}
            openHost={openMachine}
        />
    );

    return (
        <main className="workspace">
            <SidebarTabs
                active={place.section}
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
                        <SettingsButton settings={hosts.settings} />
                        <About version={version} />
                    </div>
                }
                sections={[
                    {
                        value: 'hosts',
                        navigation: (
                            <GroupFilters
                                hosts={hosts}
                                editingKey={editingKey}
                                onSelect={(hostGroup) => visit({ hostGroup })}
                            />
                        ),
                        label: t('hosts.title'),
                        icon: <Server aria-hidden="true" />,
                        content: (
                            <HostList
                                hosts={hosts}
                                mappings={mappings}
                                editingKey={editingKey}
                                inventory={inventory}
                                onOpenKey={openKey}
                                selectedHost={place.host}
                                request={place.section === 'hosts' ? linked : undefined}
                                onSelect={(host, passing) => visit({ host }, passing)}
                                navigation={navigation}
                                forwards={forwards}
                            />
                        ),
                        keepMounted: true,
                    },
                    {
                        value: 'keys',
                        navigation: (
                            <>
                                <GroupFilters
                                    hosts={hosts}
                                    editingKey={editingKey}
                                    keys={{ selected: activeGroup }}
                                    onSelect={(keyGroup) => visit({ keyGroup })}
                                />
                                <KeyFolders
                                    folders={inventory?.folders ?? []}
                                    selected={activeGroup}
                                    disabled={hosts.loading || editingKey || !!hosts.session || editing || saving}
                                    onSelect={(keyGroup) => visit({ keyGroup })}
                                    refreshKeys={refreshKeys}
                                />
                            </>
                        ),
                        label: t('keys.title'),
                        icon: <KeyRound aria-hidden="true" />,
                        content: (
                            <KeyList
                                selectedKey={place.key}
                                request={place.section === 'keys' ? linked : undefined}
                                onSelect={(key, passing) => visit({ key }, passing)}
                                navigation={navigation}
                                forwards={forwards}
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
                                notice={<SavedNotice hosts={hosts} disabled={editing || saving} />}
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
                            <Files
                                report={hosts.report}
                                mappings={mappings}
                                workspace={hosts.organization.workspace}
                                refreshKeys={refreshKeys}
                                navigation={navigation}
                                forwards={forwards}
                            />
                        ),
                        keepMounted: true,
                    },
                ]}
            />
            <ImportResults imports={imports} />
        </main>
    );
}
