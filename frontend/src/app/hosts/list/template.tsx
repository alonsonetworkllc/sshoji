import { Check, FileText, Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import { HostEditor } from '@/app/hosts/edit/template';
import { Organize } from '@/app/workspace/organize/template';
import * as m from 'motion/react-m';
import { HostTable } from '@/app/hosts/list/components/table';
import type { useHostList } from '@/app/hosts/list/use-host-list';
import type { KeyMappings } from '@/app/workspace/overview/use-workspace';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { useBrowserFocus } from '@/components/templates/data-table/use-browser-focus';
import './browser.scss';

interface Props {
    hosts: ReturnType<typeof useHostList>;
    mappings?: KeyMappings;
    editingKey?: boolean;
}

export function HostList({ hosts, mappings, editingKey }: Props) {
    const { t } = useLocalize();

    const {
        status,
        organization: { workspace, editor, index, blocks },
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

    const browser = useBrowserFocus(!!session || !!editor, loading);
    const creating = session?.row === null;
    const locked = loading || editingKey || !!session;

    return (
        <>
            {creating && <HostEditor session={session} onCancel={cancel} onSaved={saved} />}
            {editor && <Organize {...editor} />}
            <section className="hosts" aria-busy={loading} {...browser} hidden={creating || !!editor}>
                <header className="toolbar">
                    <h1>{t('hosts.title')}</h1>
                    <code>~/.ssh/config</code>
                    <div className="actions">
                        <m.button
                            type="button"
                            className="reload"
                            aria-label={t('hosts.reload')}
                            title={t('hosts.reload')}
                            onClick={reload}
                            disabled={locked}
                            {...press}
                        >
                            <RefreshCw aria-hidden="true" />
                        </m.button>
                        {canCreate && (
                            <m.button type="button" className="primary" onClick={create} disabled={locked} {...press}>
                                <Plus aria-hidden="true" />
                                {t('hosts.newHost')}
                            </m.button>
                        )}
                    </div>
                </header>
                {backup !== undefined && (
                    <div className="notice saved" role="status">
                        <Check aria-hidden="true" />
                        <div>
                            <strong>{t('hosts.saved')}</strong>
                            {backup && (
                                <p>
                                    {t('hosts.backup')} <code>{backup}</code>
                                </p>
                            )}
                        </div>
                    </div>
                )}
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
                {(blocks.length > 0 || index.group) && (
                    <HostTable
                        blocks={blocks}
                        hosts={hosts}
                        loading={loading || !!editingKey || creating}
                        organization={index}
                        mappings={mappings}
                    />
                )}
            </section>
        </>
    );
}
