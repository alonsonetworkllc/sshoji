import { KeyRound, Server, ShieldCheck, SquareTerminal } from 'lucide-react';
import { HostList } from '@/app/hosts/list/template';
import { GroupFilters } from '@/app/hosts/list/components/group-filters';
import { SidebarTabs } from '@/components/ui/tabs/tabs';
import { ImportResults } from '@/app/keys/import/template';
import { useImports } from '@/app/keys/import/use-imports';
import { KeyList } from '@/app/keys/list/template';
import { useWorkspace } from '@/app/workspace/overview/use-workspace';
import { useLocalize } from '@/core/providers';
import './style.scss';

export function Workspace() {
    const { t } = useLocalize();
    const { hosts, inventory, mappings, editingKey, setEditingKey, refreshKeys } = useWorkspace();
    const imports = useImports(refreshKeys);

    return (
        <main className="workspace">
            <ImportResults imports={imports} />
            <SidebarTabs
                brand={
                    <div className="brand">
                        <SquareTerminal aria-hidden="true" />
                        {t('app.name')}
                    </div>
                }
                label={t('app.workspace')}
                footer={
                    <small title={t('app.privacy')}>
                        <ShieldCheck aria-hidden="true" />
                        {t('app.privacy')}
                    </small>
                }
                sections={[
                    {
                        value: 'hosts',
                        navigation: <GroupFilters hosts={hosts} editingKey={editingKey} />,
                        label: t('hosts.title'),
                        icon: <Server aria-hidden="true" />,
                        content: <HostList hosts={hosts} mappings={mappings} editingKey={editingKey} />,
                        keepMounted: true,
                    },
                    {
                        value: 'keys',
                        label: t('keys.title'),
                        icon: <KeyRound aria-hidden="true" />,
                        content: (
                            <KeyList
                                refreshKeys={refreshKeys}
                                onImport={imports.choose}
                                importing={imports.choosing}
                                report={hosts.report}
                                inventory={hosts.loading ? undefined : inventory}
                                onReload={hosts.reload}
                                onSaved={hosts.saved}
                                editing={!!hosts.session || !!hosts.organization.editor}
                                onEditingChange={setEditingKey}
                            />
                        ),
                        keepMounted: true,
                    },
                ]}
            />
        </main>
    );
}
