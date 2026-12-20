import {
    Dialog,
    DialogBackdrop,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@ui-sdk/react/dialog';
import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import { Textarea } from '@ui-sdk/react/textarea';
import { Check, CodeXml, ListPlus, Plus, SlidersHorizontal, Trash2, TriangleAlert } from 'lucide-react';
import { LayoutGroup } from 'motion/react';
import * as m from 'motion/react-m';
import { blockText } from '@/app/hosts/directives/block';
import { useDirectives, type DirectiveProps } from '@/app/hosts/directives/use-directives';
import { fadeIn, press, riseIn } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './style.scss';

/** Edit one Host declaration without writing the configuration file. */
export function DirectiveModal(props: DirectiveProps) {
    const { t } = useLocalize();
    const { busy, error, onReload } = props;
    const { form, group, fields, present, rows, available, add, repeat, remove, edit, changeView, dismiss, apply } =
        useDirectives(props);
    return (
        <Dialog
            open={present}
            container={document.body}
            onOpenChange={dismiss}
            dismissible={!busy}
            closeOnOutsidePress={false}
        >
            <DialogBackdrop className="directive-shade" render={<m.div {...fadeIn} exit={fadeIn.initial} />} />
            <DialogContent
                inline={!('showPopover' in HTMLElement.prototype)}
                initialFocus=".filter input"
                className="directives"
                aria-busy={busy}
                render={<m.div {...riseIn} exit={riseIn.initial} />}
            >
                <form.AppForm>
                    <fieldset disabled={busy}>
                        <Tabs defaultValue="fields" onValueChange={changeView}>
                            <header>
                                <DialogTitle>{t('directives.title')}</DialogTitle>
                                <LayoutGroup id={group}>
                                    <TabsList aria-label={t('directives.title')}>
                                        <TabsTab value="fields" render={<m.button {...press} />}>
                                            {({ selected }) => (
                                                <>
                                                    {selected && <m.span className="indicator" layoutId="selection" />}
                                                    <SlidersHorizontal aria-hidden="true" />
                                                    {t('directives.fields')}
                                                </>
                                            )}
                                        </TabsTab>
                                        <TabsTab value="source" render={<m.button {...press} />}>
                                            {({ selected }) => (
                                                <>
                                                    {selected && <m.span className="indicator" layoutId="selection" />}
                                                    <CodeXml aria-hidden="true" />
                                                    {t('directives.source')}
                                                </>
                                            )}
                                        </TabsTab>
                                    </TabsList>
                                </LayoutGroup>
                                <DialogDescription>
                                    <TriangleAlert aria-hidden="true" />
                                    {t('directives.warning')}
                                </DialogDescription>
                            </header>
                            <TabsPanel value="fields">
                                <m.div className="fields" ref={fields} {...fadeIn}>
                                    <div className="filter">
                                        <form.AppField name="search">
                                            {(field) => <field.TextField label={t('directives.search')} />}
                                        </form.AppField>
                                    </div>
                                    <div className="options">
                                        {rows.length > 0 && <h3>{t('directives.configured')}</h3>}
                                        {rows.map(({ index, label, locked, canRepeat }) => (
                                            <div className="option" key={index} data-line={index}>
                                                <form.AppField name={`lines[${index}].value`}>
                                                    {(field) =>
                                                        locked ? (
                                                            <Field className="field">
                                                                <FieldLabel>{label}</FieldLabel>
                                                                <Input readOnly value={field.state.value} />
                                                            </Field>
                                                        ) : (
                                                            <field.TextField label={label} />
                                                        )
                                                    }
                                                </form.AppField>
                                                {canRepeat && (
                                                    <>
                                                        <m.button
                                                            type="button"
                                                            aria-label={t('directives.repeat', { name: label })}
                                                            title={t('directives.repeat', { name: label })}
                                                            onClick={() => repeat(index)}
                                                            {...press}
                                                        >
                                                            <ListPlus aria-hidden="true" />
                                                        </m.button>
                                                        <m.button
                                                            type="button"
                                                            aria-label={t('directives.remove', { name: label })}
                                                            title={t('directives.remove', { name: label })}
                                                            onClick={() => remove(index)}
                                                            {...press}
                                                        >
                                                            <Trash2 aria-hidden="true" />
                                                        </m.button>
                                                    </>
                                                )}
                                            </div>
                                        ))}
                                        {available.length > 0 && (
                                            <>
                                                <h3>{t('directives.available')}</h3>
                                                <div className="catalog">
                                                    {available.map((name) => (
                                                        <m.button
                                                            key={name}
                                                            type="button"
                                                            aria-label={t('directives.add', { name })}
                                                            onClick={() => add(name)}
                                                            {...press}
                                                        >
                                                            <Plus aria-hidden="true" />
                                                            {name}
                                                        </m.button>
                                                    ))}
                                                </div>
                                            </>
                                        )}
                                        {!rows.length && !available.length && (
                                            <p role="status">{t('directives.empty')}</p>
                                        )}
                                    </div>
                                </m.div>
                            </TabsPanel>
                            <TabsPanel value="source">
                                <m.div className="source" {...fadeIn}>
                                    <form.AppField name="lines">
                                        {(field) => (
                                            <Field className="field">
                                                <FieldLabel>{t('directives.block')}</FieldLabel>
                                                <Textarea
                                                    dir="ltr"
                                                    value={blockText(field.state.value, true)}
                                                    onValueChange={edit}
                                                    onBlur={field.handleBlur}
                                                    autoComplete="off"
                                                    autoCapitalize="off"
                                                    spellCheck={false}
                                                    wrap="off"
                                                />
                                                <FieldDescription>{t('directives.scope')}</FieldDescription>
                                            </Field>
                                        )}
                                    </form.AppField>
                                </m.div>
                            </TabsPanel>
                        </Tabs>
                    </fieldset>
                    <footer>
                        {error && present && <p role="alert">{error}</p>}
                        <DialogClose disabled={busy} render={<m.button {...press} />}>
                            {t('directives.cancel')}
                        </DialogClose>
                        {onReload ? (
                            <m.button type="button" className="primary" disabled={busy} onClick={onReload} {...press}>
                                {t(busy ? 'editor.reloading' : 'editor.reload')}
                            </m.button>
                        ) : (
                            <m.button type="button" className="primary" disabled={busy} onClick={apply} {...press}>
                                <Check aria-hidden="true" />
                                {t(busy ? 'directives.applying' : 'directives.apply')}
                            </m.button>
                        )}
                    </footer>
                </form.AppForm>
            </DialogContent>
        </Dialog>
    );
}
