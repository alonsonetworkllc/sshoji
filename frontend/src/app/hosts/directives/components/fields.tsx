import { TabsPanel } from '@ui-sdk/react/tabs';
import * as m from 'motion/react-m';
import type { useDirectives } from '@/app/hosts/directives/use-directives';
import { SearchField } from '@/components/ui/field/search';
import { fadeIn } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { Option } from './option';
import { OptionActions } from './option-actions';

type Props = Pick<ReturnType<typeof useDirectives>, 'form' | 'fields' | 'rows' | 'available' | 'repeat' | 'remove'>;

export function DirectiveFields({ form, fields, rows, available, repeat, remove }: Props) {
    const { t } = useLocalize();

    return (
        <TabsPanel value="fields">
            <m.div className="fields" ref={fields} {...fadeIn}>
                <div className="filter">
                    <form.AppField name="search">
                        {(field) => (
                            <SearchField
                                label={t('directives.search')}
                                clear={t('hosts.clear')}
                                value={field.state.value}
                                onChange={field.handleChange}
                            />
                        )}
                    </form.AppField>
                </div>
                <div className="options">
                    <p>{t('directives.hint')}</p>
                    {rows.length > 0 && <h3>{t('directives.configured')}</h3>}
                    {rows.map(({ index, key, label, locked, canRepeat }) => (
                        <div className="option" key={`${key}:${index}`} data-line={index}>
                            <form.AppField name={`lines[${index}].value`}>
                                {() => <Option keyword={key} label={label} locked={locked} explain />}
                            </form.AppField>
                            {canRepeat && (
                                <OptionActions
                                    label={label}
                                    repeat={() => repeat(index)}
                                    remove={() => remove(index)}
                                />
                            )}
                        </div>
                    ))}
                    {available.length > 0 && <h3>{t('directives.available')}</h3>}
                    {available.map((name) => (
                        <form.AppField key={name} name={`pending.${name}`}>
                            {(field) => (
                                <div className="option">
                                    <Option
                                        keyword={name.toLowerCase()}
                                        label={name}
                                        locked={false}
                                        onUnset={() => remove(name)}
                                        explain
                                    />
                                    {field.state.value?.trim() && (
                                        <OptionActions
                                            label={name}
                                            repeat={() => repeat(name)}
                                            remove={() => remove(name)}
                                        />
                                    )}
                                </div>
                            )}
                        </form.AppField>
                    ))}
                    {!rows.length && !available.length && <p role="status">{t('directives.empty')}</p>}
                </div>
            </m.div>
        </TabsPanel>
    );
}
