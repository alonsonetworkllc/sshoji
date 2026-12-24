import { FilePlus, FolderOpen, Import, KeyRound, RefreshCw } from 'lucide-react';
import { useRef } from 'react';
import { GenerateKey } from '@/app/keys/generate/template';
import * as m from 'motion/react-m';
import { HostEditor } from '@/app/hosts/edit/template';
import { chooseKeyFile, chooseKeyFolder } from '@/app/keys/api';
import { KeyTable } from './components/table';
import { useKeyList, type KeyListProps } from './use-key-list';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { useBrowserFocus } from '@/components/templates/data-table/use-browser-focus';
import { HelpPopover } from '@/components/ui/popover/help';
import { Hint } from '@/components/ui/tooltip/hint';
import './style.scss';

export function KeyList(props: KeyListProps) {
    const { t } = useLocalize();
    const { inventory, editing, onReload } = props;

    const {
        session,
        cancel,
        saved,
        choose,
        picker,
        stale,
        editable,
        edit,
        assign,
        interrupted,
        loading,
        disabled,
        generation,
        openGeneration,
        closeGeneration,
    } = useKeyList(props);

    const trigger = useRef<HTMLButtonElement>(null);
    const browser = useBrowserFocus(!!session, loading);

    return (
        <>
            {session && (
                <HostEditor
                    key={`${session.revision}:${session.row}`}
                    session={session}
                    onCancel={cancel}
                    onSaved={saved}
                />
            )}
            {generation && <GenerateKey trigger={trigger} refreshKeys={props.refreshKeys} close={closeGeneration} />}
            <section className="keys" aria-busy={loading} {...browser}>
                <header className="toolbar" data-tauri-drag-region="">
                    <div className="section-title" data-tauri-drag-region="">
                        <h1 data-tauri-drag-region="">{t('keys.title')}</h1>
                        {inventory && (
                            <small data-tauri-drag-region="">
                                {t('app.total')}: {inventory.keys.length}
                            </small>
                        )}
                    </div>
                    <HelpPopover label={t('keyList.importInfo')}>{t('keys.drop')}</HelpPopover>
                    <div className="actions">
                        <Hint text={t('hosts.reload')}>
                            <m.button
                                type="button"
                                className="reload"
                                aria-label={t('hosts.reload')}
                                disabled={disabled}
                                onClick={onReload}
                                {...press}
                            >
                                <RefreshCw aria-hidden="true" />
                            </m.button>
                        </Hint>
                        <Hint text={t('keys.file')}>
                            <m.button
                                type="button"
                                aria-label={t('keys.file')}
                                disabled={disabled || props.importing}
                                onClick={() => choose(chooseKeyFile)}
                                {...press}
                            >
                                <FilePlus aria-hidden="true" />
                            </m.button>
                        </Hint>
                        <Hint text={t('keys.folder')}>
                            <m.button
                                type="button"
                                aria-label={t('keys.folder')}
                                disabled={disabled || props.importing}
                                onClick={() => choose(chooseKeyFolder)}
                                {...press}
                            >
                                <FolderOpen aria-hidden="true" />
                            </m.button>
                        </Hint>
                        <Hint text={t('keys.import')}>
                            <m.button
                                type="button"
                                aria-label={t('keys.import')}
                                disabled={props.importing || picker === 'choosing'}
                                onClick={props.onImport}
                                {...press}
                            >
                                <Import aria-hidden="true" />
                            </m.button>
                        </Hint>
                    </div>
                    <div className="actions">
                        <Hint text={t('keys.generate')}>
                            <m.button
                                type="button"
                                ref={trigger}
                                aria-label={t('keys.generate')}
                                disabled={props.importing || picker === 'choosing'}
                                onClick={openGeneration}
                                {...press}
                            >
                                <KeyRound aria-hidden="true" />
                            </m.button>
                        </Hint>
                    </div>
                </header>
                {picker === 'failed' && <p role="alert">{t('keys.chooseFailed')}</p>}
                {inventory === undefined && <p role="status">{t('keys.loading')}</p>}
                {inventory === null && <p role="alert">{t('keys.failed')}</p>}
                {inventory?.partial && <p role="status">{t('keys.partial')}</p>}
                {stale && <p role="status">{t('keys.stale')}</p>}
                {editing && <p role="status">{t('keys.busy')}</p>}
                {interrupted && <p role="alert">{t('keyList.interrupted')}</p>}
                {inventory && (
                    <KeyTable
                        entries={inventory.keys}
                        report={editable}
                        edit={edit}
                        assign={assign}
                        onOpenHost={props.onOpenHost}
                        refreshKeys={props.refreshKeys}
                        disabled={disabled}
                        selectedPath={props.selectedPath}
                        organization={props.organization}
                        activeGroup={props.activeGroup}
                    />
                )}
            </section>
        </>
    );
}
