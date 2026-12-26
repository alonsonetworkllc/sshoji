import { Plus } from 'lucide-react';
import * as m from 'motion/react-m';
import { identityLimit } from '@/app/hosts/edit/schema';
import type { HostDraft } from '@/app/hosts/types';
import { useTypedAppFormContext } from '@/core/form';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { IdentityActions } from './identity-actions';

/** Identity paths typed by hand. IdentityPicker chooses among keys sshoji already found. */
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
                            <IdentityActions
                                index={index}
                                count={list.state.value.length}
                                move={list.swapValues}
                                remove={list.removeValue}
                            />
                        </div>
                    ))}
                </section>
            )}
        </form.Field>
    );
}
