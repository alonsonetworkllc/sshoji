import { FileText, RefreshCw, TriangleAlert } from 'lucide-react';
import * as m from 'motion/react-m';
import { HostTable } from '@/app/hosts/list/table';
import { useHostList } from '@/app/hosts/list/use-host-list';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './browser.scss';

export function HostList() {
    const { t } = useLocalize();
    const { status, blocks, diagnostics, loading, reload } = useHostList();
    return (
        <section className="hosts" aria-busy={loading}>
            <header>
                <h1>{t('hosts.title')}</h1>
                <code>~/.ssh/config</code>
                <m.button type="button" onClick={reload} disabled={loading} {...press}>
                    <RefreshCw aria-hidden="true" />
                    {t('hosts.reload')}
                </m.button>
            </header>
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
            {blocks.length > 0 && (
                <>
                    <p>{t('hosts.summary')}</p>
                    <HostTable blocks={blocks} />
                </>
            )}
        </section>
    );
}
