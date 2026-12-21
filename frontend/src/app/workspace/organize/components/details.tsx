import { Check, CircleOff } from 'lucide-react';
import * as m from 'motion/react-m';
import { EntryField } from '@/app/workspace/organize/components/entry-field';
import { choices, MachineIcon } from '@/app/workspace/organize/components/icon';
import { useDetails } from '@/app/workspace/organize/use-details';
import type { Controls } from '@/app/workspace/organize/use-organize';
import type { Group, Machine } from '@/app/workspace/types';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface DetailsProps {
    machine: Machine;
    groups: Group[];
    controls: Controls;
}

export function Details({ machine, groups, controls }: DetailsProps) {
    const { t } = useLocalize();
    const form = useDetails(machine, controls.save);

    return (
        <form.AppForm>
            <form.Form>
                <form.AppField name="description">
                    {() => <EntryField label={t('organize.description')} />}
                </form.AppField>
                <form.AppField name="icon">
                    {(field) => (
                        <fieldset className="icons">
                            <legend>{t('organize.icon')}</legend>
                            {choices.map((name) => (
                                <label key={name}>
                                    <input
                                        type="radio"
                                        name="icon"
                                        checked={field.state.value === name}
                                        onChange={() => field.handleChange(name)}
                                    />
                                    {name ? <MachineIcon name={name} /> : <CircleOff aria-hidden="true" />}
                                    {name ? t(`organize.icons.${name}`) : t('organize.none')}
                                    {field.state.value === name && <Check className="check" aria-hidden="true" />}
                                </label>
                            ))}
                        </fieldset>
                    )}
                </form.AppField>
                <form.AppField name="groups">
                    {(field) => (
                        <fieldset className="memberships">
                            <legend>{t('organize.groups')}</legend>
                            {!groups.length && <p>{t('organize.noGroups')}</p>}
                            {groups.map(({ id, name }) => (
                                <label key={id}>
                                    <input
                                        type="checkbox"
                                        checked={field.state.value.includes(id)}
                                        onChange={(event) =>
                                            field.handleChange(
                                                event.target.checked
                                                    ? [...field.state.value, id]
                                                    : field.state.value.filter((value) => value !== id),
                                            )
                                        }
                                    />
                                    {name}
                                </label>
                            ))}
                        </fieldset>
                    )}
                </form.AppField>
                <footer>
                    <m.button className="primary" type="submit" {...press}>
                        {t('organize.details')}
                    </m.button>
                </footer>
            </form.Form>
        </form.AppForm>
    );
}
