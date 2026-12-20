import { ArrowDown, ArrowLeft, ArrowUp, FileDiff, FileText, Plus, Save, Trash2, TriangleAlert } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { DirectiveModal } from '@/app/hosts/directives/template';
import type { HostEditorProps } from '@/app/hosts/edit/machine';
import { identityLimit } from '@/app/hosts/edit/schema';
import { useEditHost } from '@/app/hosts/edit/use-edit-host';
import type { HostDraft, HostPreview } from '@/app/hosts/types';
import { useTypedAppFormContext } from '@/core/form';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './style.scss';

function Changes({ preview }: { preview: HostPreview }) {
    const { t } = useLocalize();
    return (
        <>
            <p className="location">
                <FileText aria-hidden="true" />
                {t('editor.location')}
                <code dir="ltr">
                    {preview.file}:{preview.line}
                </code>
            </p>
            {preview.earlier.length > 0 && (
                <aside>
                    <TriangleAlert aria-hidden="true" />
                    <div>
                        <p>{t('editor.earlier')}</p>
                        <ul>
                            {preview.earlier.map((location, index) => (
                                <li key={index}>
                                    <code dir="ltr">{location}</code>
                                </li>
                            ))}
                        </ul>
                    </div>
                </aside>
            )}
            <div className="diff" dir="ltr">
                {preview.diff.map(({ kind, line, text }, index) => (
                    <div key={index} className={kind}>
                        <span>{line}</span>
                        <span role="img" aria-label={t(kind === 'add' ? 'editor.added' : 'editor.removed')}>
                            {kind === 'add' ? '+' : '−'}
                        </span>
                        <code>{text}</code>
                    </div>
                ))}
            </div>
        </>
    );
}

function Identities({ defaults }: { defaults: HostDraft }) {
    const { t } = useLocalize();
    const form = useTypedAppFormContext({ defaultValues: defaults });
    return (
        <form.Field name="identities" mode="array">
            {(list) => (
                <section className="identities">
                    <header>
                        <h2>{t('hosts.identity')}</h2>
                        <m.button
                            type="button"
                            disabled={list.state.value.length >= identityLimit}
                            onClick={() => list.pushValue('')}
                            {...press}
                        >
                            <Plus aria-hidden="true" />
                            {t('editor.addIdentity')}
                        </m.button>
                    </header>
                    <p>{t('editor.identitiesHelp')}</p>
                    {list.state.value.map((_, index) => (
                        <div key={index}>
                            <form.AppField name={`identities[${index}]`}>
                                {(field) => (
                                    <field.TextField label={t('editor.identity', { number: index + 1 })} required />
                                )}
                            </form.AppField>
                            <m.button
                                type="button"
                                aria-label={t('editor.moveUp', { number: index + 1 })}
                                disabled={index === 0}
                                onClick={() => list.swapValues(index, index - 1)}
                                {...press}
                            >
                                <ArrowUp aria-hidden="true" />
                            </m.button>
                            <m.button
                                type="button"
                                aria-label={t('editor.moveDown', { number: index + 1 })}
                                disabled={index === list.state.value.length - 1}
                                onClick={() => list.swapValues(index, index + 1)}
                                {...press}
                            >
                                <ArrowDown aria-hidden="true" />
                            </m.button>
                            <m.button
                                type="button"
                                aria-label={t('editor.removeIdentity', { number: index + 1 })}
                                onClick={() => list.removeValue(index)}
                                {...press}
                            >
                                <Trash2 aria-hidden="true" />
                            </m.button>
                        </div>
                    ))}
                </section>
            )}
        </form.Field>
    );
}

export function HostEditor(props: HostEditorProps) {
    const { t } = useLocalize();
    const {
        form,
        heading,
        target,
        source,
        impact,
        defaults,
        multiple,
        requireDestination,
        applied,
        dialog,
        opening,
        applying,
        open,
        apply,
        dismiss,
        error,
        preview,
        previewing,
        saving,
        reloading,
        needsReload,
        cancel,
        back,
        save,
        reload,
    } = useEditHost(props);
    return (
        <section className="host-editor" aria-busy={previewing || saving || reloading}>
            <header>
                <h1 ref={heading} tabIndex={-1}>
                    {t(preview ? 'editor.review' : target ? 'editor.edit' : 'editor.create')}
                </h1>
                {target && <code dir="ltr">{target}</code>}
                {source && !preview && (
                    <small dir="ltr">
                        {source.file}:{source.line}
                    </small>
                )}
                {!preview && (
                    <m.button
                        type="button"
                        aria-haspopup="dialog"
                        disabled={previewing || needsReload || opening}
                        onClick={open}
                        {...press}
                    >
                        <FileText aria-hidden="true" />
                        {t(opening ? 'editor.loading' : 'editor.all')}
                    </m.button>
                )}
            </header>
            {impact && (
                <aside>
                    <TriangleAlert aria-hidden="true" />
                    {t(impact)}
                </aside>
            )}
            {preview ? (
                <>
                    <Changes preview={preview} />
                    <footer>
                        <m.button type="button" onClick={back} disabled={saving} {...press}>
                            <ArrowLeft aria-hidden="true" />
                            {t('editor.back')}
                        </m.button>
                        <m.button type="button" onClick={cancel} disabled={saving} {...press}>
                            {t('editor.cancel')}
                        </m.button>
                        <m.button
                            type="button"
                            className="primary"
                            onClick={() => save(preview.id)}
                            disabled={saving}
                            {...press}
                        >
                            <Save aria-hidden="true" />
                            {t(saving ? 'editor.saving' : 'editor.save')}
                        </m.button>
                    </footer>
                </>
            ) : (
                <form.AppForm>
                    <form.Form>
                        <p>{t(applied ? 'editor.applied' : 'editor.summary')}</p>
                        <fieldset disabled={previewing || reloading || opening}>
                            <div className="connection">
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
                                        <field.TextField label={t('hosts.destination')} required={requireDestination} />
                                    )}
                                </form.AppField>
                                <form.AppField name="user">
                                    {(field) => <field.TextField label={t('hosts.user')} />}
                                </form.AppField>
                                <form.AppField name="port">
                                    {(field) => <field.TextField label={t('hosts.port')} inputMode="numeric" />}
                                </form.AppField>
                            </div>
                            <Identities defaults={defaults} />
                        </fieldset>
                        <footer>
                            {error && dialog === null && (
                                <aside role="alert">
                                    <TriangleAlert aria-hidden="true" />
                                    {t(`editor.errors.${error}`)}
                                </aside>
                            )}
                            <m.button type="button" onClick={cancel} {...press}>
                                {t('editor.cancel')}
                            </m.button>
                            {needsReload ? (
                                <m.button
                                    type="button"
                                    className="primary"
                                    onClick={reload}
                                    disabled={reloading}
                                    {...press}
                                >
                                    {t(reloading ? 'editor.reloading' : 'editor.reload')}
                                </m.button>
                            ) : (
                                <m.button type="submit" className="primary" disabled={previewing || opening} {...press}>
                                    <FileDiff aria-hidden="true" />
                                    {t(previewing ? 'editor.previewing' : 'editor.preview')}
                                </m.button>
                            )}
                        </footer>
                    </form.Form>
                </form.AppForm>
            )}
            <AnimatePresence>
                {dialog !== null && (
                    <DirectiveModal
                        text={dialog}
                        onApply={apply}
                        onCancel={dismiss}
                        busy={applying || reloading}
                        onReload={error === 'stale' || error === 'readOnly' ? reload : undefined}
                        error={error ? t(`editor.errors.${error}`) : null}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}
