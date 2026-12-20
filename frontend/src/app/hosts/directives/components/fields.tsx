import { Field, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { TabsPanel } from '@ui-sdk/react/tabs';
import { ListPlus, Plus, Trash2 } from 'lucide-react';
import * as m from 'motion/react-m';
import type { useDirectives } from '@/app/hosts/directives/use-directives';
import { fadeIn, press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

type Props = Pick<
    ReturnType<typeof useDirectives>,
    'form' | 'fields' | 'rows' | 'available' | 'add' | 'repeat' | 'remove'
>;

export function DirectiveFields({ form, fields, rows, available, add, repeat, remove }: Props) {
    const { t } = useLocalize();

    return (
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
                    {!rows.length && !available.length && <p role="status">{t('directives.empty')}</p>}
                </div>
            </m.div>
        </TabsPanel>
    );
}
