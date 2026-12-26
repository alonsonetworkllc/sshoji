import { FileText, History, Plus, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { HostEditor } from '@/app/hosts/edit/template';
import { Organize } from '@/app/workspace/organize/template';
import { AnimatePresence } from 'motion/react';
import { SavedNotice } from '@/app/hosts/list/components/saved-notice';
import { reviewOnly } from '@/app/hosts/rules';
import { Versions } from '@/app/hosts/versions/template';
import { HostTable } from '@/app/hosts/list/components/table';
import type { useHostList } from '@/app/hosts/list/use-host-list';
import type { KeyMappings } from '@/app/workspace/overview/use-workspace';
import type { Inventory } from '@/app/keys/types';
import { useLocalize } from '@/core/providers';
import { useBrowserFocus } from '@/components/templates/data-table/use-browser-focus';
import { SectionHeader } from '@/components/templates/section-header/section-header';
import { IconButton } from '@/components/ui/button/icon-button';
import './browser.scss';

interface Props {
    hosts: ReturnType<typeof useHostList>;
    mappings?: KeyMappings;
    editingKey?: boolean;
    inventory?: Inventory | null;
    onOpenKey?: (path: string) => void;
    selectedHost?: string;
    request?: object;
    onSelect?: (id: string, passing: boolean) => void;
    navigation?: ReactNode;
    forwards?: ReactNode;
}

export function HostList({
    hosts,
    mappings,
    editingKey,
    inventory,
    onOpenKey,
    navigation,
    forwards,
    ...selection
}: Props) {
    const { t } = useLocalize();

    const {
        status,
        organization: { workspace, local, editing, managing, manage, index, blocks },
        pending,
        diagnostics,
        loading,
        reload,
        canCreate,
        createReason,
        create,
        cancel,
        session,
        saved,
        restore,
        browsing,
        setBrowsing,
        settings,
        connectFailure,
    } = hosts;

    const browser = useBrowserFocus(!!session || editing, loading);
    const standalone = session && reviewOnly(session) ? session : undefined;
    const locked = loading || editingKey || !!session || editing;

    return (
        <>
            {standalone && (
                <HostEditor key={standalone.revision} session={standalone} onCancel={cancel} onSaved={saved} />
            )}
            <AnimatePresence>
                {browsing && !session && <Versions onRestore={restore} close={() => setBrowsing(false)} />}
            </AnimatePresence>
            {managing && local && <Organize {...local} machine={null} onClose={() => manage(false)} />}
            <section className="hosts" aria-busy={loading} {...browser} hidden={managing}>
                <SectionHeader
                    navigation={navigation}
                    shared={forwards}
                    title={t('hosts.title')}
                    total={blocks.length}
                    onReload={reload}
                    disabled={locked}
                >
                    {hosts.report && (
                        <IconButton
                            label={t('hosts.versions.title')}
                            onClick={() => setBrowsing(true)}
                            disabled={locked}
                        >
                            <History aria-hidden="true" />
                        </IconButton>
                    )}
                    {canCreate && (
                        <IconButton label={t('hosts.newHost')} shortcut="new" onClick={create} disabled={locked}>
                            <Plus aria-hidden="true" />
                        </IconButton>
                    )}
                </SectionHeader>
                <SavedNotice hosts={hosts} disabled={editingKey || editing} />
                {pending && !workspace ? (
                    <p role="alert">{t('hosts.pending')}</p>
                ) : (
                    workspace === null && <p role="status">{t('hosts.unavailable')}</p>
                )}
                {settings.failed && !settings.opened && <p role="alert">{t('settings.failed')}</p>}
                {connectFailure && (
                    <p role="alert">
                        {t('connections.connectFailed', { alias: connectFailure.alias })}{' '}
                        {t(`connections.errors.${connectFailure.error}`)}
                    </p>
                )}
                {createReason && <p>{t(`hosts.reasons.${createReason}`)}</p>}
                {status === 'loading' && <p role="status">{t('hosts.loading')}</p>}
                {status !== 'ready' && status !== 'loading' && (
                    <div className="notice" role="status">
                        <FileText aria-hidden="true" />
                        <div>
                            <strong>{t(`hosts.${status}`)}</strong>
                            <p>{t(`hosts.${status}Help`)}</p>
                        </div>
                    </div>
                )}
                {diagnostics.length > 0 && (
                    <details className="issues" open>
                        <summary>
                            <TriangleAlert aria-hidden="true" />
                            {t('hosts.skipped')} ({diagnostics.length})
                        </summary>
                        <ul>
                            {diagnostics.map(({ code, file, line }, index) => (
                                <li key={index}>
                                    <code dir="ltr">
                                        {file}:{line}
                                    </code>{' '}
                                    {t(`hosts.diagnostics.${code}`)}
                                </li>
                            ))}
                        </ul>
                    </details>
                )}
                {hosts.report && (
                    <HostTable
                        blocks={blocks}
                        hosts={hosts}
                        loading={loading || !!editingKey || !!standalone}
                        inventory={inventory}
                        onOpenKey={onOpenKey}
                        {...selection}
                        onDelete={hosts.reviewDeletion}
                        organization={index}
                        mappings={mappings}
                    />
                )}
            </section>
        </>
    );
}
