import { TriangleAlert } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { EditorActions } from './components/actions';
import { Sheet } from './components/sheet';
import { Additional } from '@/app/hosts/edit/components/additional';
import { Review } from '@/app/hosts/edit/components/review';
import { Identities } from '@/app/hosts/edit/components/identities';
import type { HostEditorProps } from '@/app/hosts/edit/machine';
import { useEditHost } from '@/app/hosts/edit/use-edit-host';
import { useLocalize } from '@/core/providers';
import { Hint } from '@/components/ui/tooltip/hint';
import './style.scss';

export function HostEditor(props: HostEditorProps) {
    const { t } = useLocalize();

    const editor = useEditHost(props);

    const {
        form,
        heading,
        panel,
        target,
        title,
        source,
        impact,
        defaults,
        multiple,
        requireDestination,
        applied,
        additional,
        trigger,
        dialog,
        inspecting,
        opening,
        open,
        error,
        preview,
        previewing,
        saving,
        reloading,
        needsReload,
    } = editor;

    if (props.session.delete) return <Review editor={editor} preview={preview} deleting />;

    return (
        <>
            <section
                className="host-editor"
                ref={panel}
                aria-busy={inspecting || opening || previewing || saving || reloading}
                aria-hidden={dialog !== null || !!preview}
                inert={dialog !== null || !!preview}
            >
                <form.AppForm>
                    <form.Form>
                        <header className="toolbar" data-tauri-drag-region="">
                            <h1 ref={heading} tabIndex={-1}>
                                {t(title)}
                            </h1>
                            {target && (
                                <Hint text={target}>
                                    <code dir="ltr">{target}</code>
                                </Hint>
                            )}
                            <EditorActions editor={editor} />
                        </header>
                        <div className="content">
                            {error && dialog === null && (
                                <aside role="alert">
                                    <TriangleAlert aria-hidden="true" />
                                    {t(`editor.errors.${error}`)}
                                </aside>
                            )}
                            {impact && (
                                <aside>
                                    <TriangleAlert aria-hidden="true" />
                                    {t(impact)}
                                </aside>
                            )}
                            <fieldset disabled={previewing || reloading || opening}>
                                <section className="connection">
                                    <header>
                                        <h2>{t('editor.connection')}</h2>
                                        {source && (
                                            <code dir="ltr">
                                                {source.file}:{source.line}
                                            </code>
                                        )}
                                    </header>
                                    {multiple ? (
                                        <div>
                                            <code dir="ltr">{defaults.alias}</code>
                                            <p>{t('editor.header')}</p>
                                        </div>
                                    ) : (
                                        <form.AppField name="alias">
                                            {(field) => <field.TextField label={t('editor.alias')} required />}
                                        </form.AppField>
                                    )}
                                    <form.AppField name="destination">
                                        {(field) => (
                                            <field.TextField
                                                label={t('hosts.destination')}
                                                required={requireDestination}
                                            />
                                        )}
                                    </form.AppField>
                                    <form.AppField name="user">
                                        {(field) => <field.TextField label={t('hosts.user')} />}
                                    </form.AppField>
                                    <form.AppField name="port">
                                        {(field) => (
                                            <field.TextField
                                                label={t('hosts.port')}
                                                inputMode="numeric"
                                                type={/^\d*$/.test(defaults.port) ? 'number' : 'text'}
                                            />
                                        )}
                                    </form.AppField>
                                    <p>{t('editor.summary')}</p>
                                </section>
                                <Additional
                                    additional={additional}
                                    applied={applied}
                                    trigger={trigger}
                                    open={open}
                                    inspecting={inspecting}
                                    opening={opening}
                                    needsReload={needsReload}
                                />
                                <Identities defaults={defaults} />
                            </fieldset>
                        </div>
                    </form.Form>
                </form.AppForm>
            </section>
            <Sheet editor={editor} />
            <AnimatePresence>{preview && <Review editor={editor} preview={preview} />}</AnimatePresence>
        </>
    );
}
