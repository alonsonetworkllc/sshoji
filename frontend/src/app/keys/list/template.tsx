import { FilePlus, FolderOpen, RefreshCw } from 'lucide-react';
import * as m from 'motion/react-m';
import { HostEditor } from '@/app/hosts/edit/template';
import { chooseKeyFile, chooseKeyFolder } from '@/app/keys/api';
import { KeyTable } from './components/table';
import { useKeyList, type KeyListProps } from './use-key-list';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { useBrowserFocus } from '@/components/templates/data-table/use-browser-focus';
import './style.scss';

export function KeyList(props: KeyListProps) {
    const { t } = useLocalize();
    const { inventory, editing, onReload } = props;
    const { session, cancel, saved, choose, picker, stale, editable, edit, loading, disabled } = useKeyList(props);
    const browser = useBrowserFocus(!!session, loading);

    return (
        <>
            {session && <HostEditor session={session} onCancel={cancel} onSaved={saved} />}
            <section className="keys" aria-busy={loading} {...browser}>
                <header className="toolbar">
                    <h1>{t('keys.title')}</h1>
                    <div className="actions">
                        <m.button
                            type="button"
                            className="reload"
                            aria-label={t('hosts.reload')}
                            title={t('hosts.reload')}
                            disabled={disabled}
                            onClick={onReload}
                            {...press}
                        >
                            <RefreshCw aria-hidden="true" />
                        </m.button>
                        <m.button type="button" disabled={disabled} onClick={() => choose(chooseKeyFile)} {...press}>
                            <FilePlus aria-hidden="true" />
                            {t('keys.file')}
                        </m.button>
                        <m.button type="button" disabled={disabled} onClick={() => choose(chooseKeyFolder)} {...press}>
                            <FolderOpen aria-hidden="true" />
                            {t('keys.folder')}
                        </m.button>
                    </div>
                </header>
                {picker === 'failed' && <p role="alert">{t('keys.chooseFailed')}</p>}
                {inventory === undefined && <p role="status">{t('keys.loading')}</p>}
                {inventory === null && <p role="alert">{t('keys.failed')}</p>}
                {inventory?.partial && <p role="status">{t('keys.partial')}</p>}
                {stale && <p role="status">{t('keys.stale')}</p>}
                {editing && <p role="status">{t('keys.busy')}</p>}
                {inventory && <KeyTable entries={inventory.keys} report={editable} edit={edit} />}
            </section>
        </>
    );
}
