import { useRef } from 'react';
import { GenerateKey } from '@/app/keys/generate/template';
import { HostEditor } from '@/app/hosts/edit/template';
import { AddKeys } from './components/add-keys';
import { KeyTable } from './components/table';
import { useKeyList, type KeyListProps } from './use-key-list';
import { useLocalize } from '@/core/providers';
import { useBrowserFocus } from '@/components/templates/data-table/use-browser-focus';
import { HelpPopover } from '@/components/ui/popover/help';
import { SectionHeader } from '@/components/templates/section-header/section-header';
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
                <SectionHeader
                    navigation={props.navigation}
                    shared={props.forwards}
                    title={t('keys.title')}
                    total={inventory?.keys.length}
                    note={
                        inventory?.partial && (
                            <HelpPopover label={t('keys.partial')} warning>
                                {t('keys.partialInfo')}
                            </HelpPopover>
                        )
                    }
                    onReload={onReload}
                    disabled={disabled}
                >
                    <AddKeys
                        trigger={trigger}
                        disabled={props.importing || picker === 'choosing'}
                        locked={disabled}
                        onGenerate={openGeneration}
                        onImport={props.onImport}
                        onChoose={choose}
                    />
                </SectionHeader>
                {!session && props.notice}
                {picker === 'failed' && <p role="alert">{t('keys.chooseFailed')}</p>}
                {inventory === undefined && <p role="status">{t('keys.loading')}</p>}
                {inventory === null && <p role="alert">{t('keys.failed')}</p>}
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
                        selectedKey={props.selectedKey}
                        request={props.request}
                        onSelect={props.onSelect}
                        organization={props.organization}
                        activeGroup={props.activeGroup}
                    />
                )}
            </section>
        </>
    );
}
