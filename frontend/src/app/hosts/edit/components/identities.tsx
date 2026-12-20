import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import * as m from 'motion/react-m';
import { identityLimit } from '@/app/hosts/edit/schema';
import type { HostDraft } from '@/app/hosts/types';
import { useTypedAppFormContext } from '@/core/form';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

export function Identities({ defaults }: { defaults: HostDraft }) {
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
