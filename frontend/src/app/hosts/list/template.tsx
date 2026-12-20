import { Check, FileText, Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import { HostEditor } from '@/app/hosts/edit/template';
import { Organize } from '@/app/workspace/organize/template';
import * as m from 'motion/react-m';
import { HostTable } from '@/app/hosts/list/components/table';
import { useHostList } from '@/app/hosts/list/use-host-list';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './browser.scss';

export function HostList() {
    const { t } = useLocalize();

    const {
        status,
        organization: { workspace, editor, index, blocks, setFilter },
        pending,
        diagnostics,
        loading,
        reload,
        canCreate,
        createReason,
        edit,
        cancel,
        session,
        saved,
        backup,
    } = useHostList();

    if (session) return <HostEditor session={session} onCancel={cancel} onSaved={saved} />;

    if (editor) return <Organize {...editor} />;

    return (
        <section className="hosts" aria-busy={loading}>
            <header>
                <h1>{t('hosts.title')}</h1>
                <code>~/.ssh/config</code>
                <div className="actions">
                    <m.button type="button" onClick={reload} disabled={loading} {...press}>
                        <RefreshCw aria-hidden="true" />
                        {t('hosts.reload')}
                    </m.button>
                    {canCreate && (
                        <m.button
                            type="button"
                            className="primary"
                            onClick={() => edit()}
                            disabled={loading}
                            {...press}
                        >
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
            {workspace && (
                <div className="organization">
                    <select
                        aria-label={t('hosts.filter')}
                        value={index.group}
                        onChange={(event) => setFilter(event.target.value)}
                    >
                        <option value="">{t('hosts.allGroups')}</option>
                        <option value="ungrouped">{t('hosts.ungrouped')}</option>
                        {workspace.groups.map((group) => (
                            <option key={group.id} value={group.id}>
                                {group.name}
                            </option>
                        ))}
                    </select>
                    <m.button type="button" disabled={loading} onClick={() => index.select(null)} {...press}>
                        {t('hosts.manage')}
                    </m.button>
                    {index.detached > 0 && (
                        <small>
                            {t('hosts.detached')}: {index.detached}
                        </small>
                    )}
                </div>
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
                <>
                    <p>{t('hosts.summary')}</p>
                    <HostTable blocks={blocks} onEdit={edit} loading={loading} organization={index} />
                </>
            )}
        </section>
    );
}
