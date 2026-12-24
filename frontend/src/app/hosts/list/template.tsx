import { Check, FileText, Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import { HostEditor } from '@/app/hosts/edit/template';
import { Organize } from '@/app/workspace/organize/template';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { HostTable } from '@/app/hosts/list/components/table';
import type { useHostList } from '@/app/hosts/list/use-host-list';
import type { KeyMappings } from '@/app/workspace/overview/use-workspace';
import type { HostBlock } from '@/app/hosts/types';
import type { Inventory } from '@/app/keys/types';
import { fadeIn, press, snap } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { useBrowserFocus } from '@/components/templates/data-table/use-browser-focus';
import { Hint } from '@/components/ui/tooltip/hint';
import './browser.scss';

interface Props {
    hosts: ReturnType<typeof useHostList>;
    mappings?: KeyMappings;
    editingKey?: boolean;
    inventory?: Inventory | null;
    onOpenKey?: (path: string) => void;
    selectedBlock?: HostBlock;
}

export function HostList({ hosts, mappings, editingKey, inventory, onOpenKey, selectedBlock }: Props) {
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
        backup,
    } = hosts;

    const browser = useBrowserFocus(!!session || editing, loading);
    const standalone = session?.delete ? session : undefined;
    const locked = loading || editingKey || !!session || editing;

    return (
        <>
            {standalone && <HostEditor session={standalone} onCancel={cancel} onSaved={saved} />}
            {managing && local && <Organize {...local} machine={null} onClose={() => manage(false)} />}
            <section className="hosts" aria-busy={loading} {...browser} hidden={managing}>
                <header className="toolbar" data-tauri-drag-region="">
                    <div className="section-title" data-tauri-drag-region="">
                        <h1 data-tauri-drag-region="">{t('hosts.title')}</h1>
                        <small data-tauri-drag-region="">
                            {t('app.total')}: {blocks.length}
                        </small>
                    </div>
                    <div className="actions">
                        <Hint text={t('hosts.reload')}>
                            <m.button
                                type="button"
                                className="reload"
                                aria-label={t('hosts.reload')}
                                onClick={reload}
                                disabled={locked}
                                {...press}
                            >
                                <RefreshCw aria-hidden="true" />
                            </m.button>
                        </Hint>
                        {canCreate && (
                            <Hint text={t('hosts.newHost')}>
                                <m.button
                                    type="button"
                                    aria-label={t('hosts.newHost')}
                                    onClick={create}
                                    disabled={locked}
                                    {...press}
                                >
                                    <Plus aria-hidden="true" />
                                </m.button>
                            </Hint>
                        )}
                    </div>
                </header>
                <AnimatePresence>
                    {backup !== undefined && (
                        <m.div
                            className="notice saved"
                            role="status"
                            {...fadeIn}
                            exit={{ opacity: 0 }}
                            transition={snap}
                        >
                            <Check aria-hidden="true" />
                            <div>
                                <strong>{t('hosts.saved')}</strong>
                                {backup && (
                                    <p>
                                        {t('hosts.backup')} <code>{backup}</code>
                                    </p>
                                )}
                            </div>
                        </m.div>
                    )}
                </AnimatePresence>
                {pending && !workspace ? (
                    <p role="alert">{t('hosts.pending')}</p>
                ) : (
                    workspace === null && <p role="status">{t('hosts.unavailable')}</p>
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
                        selectedBlock={selectedBlock}
                        onDelete={hosts.reviewDeletion}
                        organization={index}
                        mappings={mappings}
                    />
                )}
            </section>
        </>
    );
}
