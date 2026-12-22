import { useState } from 'react';
import { useStore } from '@tanstack/react-form';
import { FormActions } from '@/components/ui/field/actions';
import { Hint } from '@/components/ui/tooltip/hint';
import { ChevronRight, Folder, Server } from 'lucide-react';
import { EntryField } from '@/app/workspace/organize/components/entry-field';
import { AppearanceDialog } from './appearance-dialog';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import { useDetails } from '@/app/workspace/organize/use-details';
import { useDraft, type Controls } from '@/app/workspace/organize/use-organize';
import type { Group, Machine } from '@/app/workspace/types';
import { useLocalize } from '@/core/providers';
import { MembershipPicker } from './membership-picker';

interface DetailsProps {
    machine: Machine;
    groups: Group[];
    controls: Controls;
}

export function Details({ machine, groups, controls }: DetailsProps) {
    const { t } = useLocalize();
    const form = useDetails(machine, controls.save);
    const [appearance, setAppearance] = useState(false);
    const color = useStore(form.store, (state) => state.values.color);
    const [memberships, setMemberships] = useState(false);
    const available = groups.filter((group) => group.hosts !== false);

    const dirty = useStore(
        form.store,
        ({ values }) =>
            values.description !== machine.description ||
            values.icon !== machine.icon ||
            values.color !== machine.color ||
            values.groups.length !== machine.groups.length ||
            values.groups.some((id) => !machine.groups.includes(id)),
    );

    useDraft(dirty, controls.trackDraft);

    return (
        <form.AppForm>
            <form.Form>
                <div className="description">
                    <form.AppField name="icon">
                        {(field) => (
                            <>
                                <Hint text={t('organize.appearance')}>
                                    <button
                                        type="button"
                                        className={`group-icon ${color || 'default'}`}
                                        aria-label={t('organize.icon')}
                                        onClick={() => setAppearance(true)}
                                    >
                                        {field.state.value ? (
                                            <MachineIcon name={field.state.value} />
                                        ) : (
                                            <Server aria-hidden="true" />
                                        )}
                                    </button>
                                </Hint>
                                {appearance && (
                                    <AppearanceDialog
                                        icon={field.state.value}
                                        color={color}
                                        close={() => setAppearance(false)}
                                        apply={(icon, value) => {
                                            field.handleChange(icon);
                                            form.setFieldValue('color', value);
                                            setAppearance(false);
                                        }}
                                    />
                                )}
                            </>
                        )}
                    </form.AppField>
                    <form.AppField name="description">
                        {() => <EntryField label={t('organize.description')} />}
                    </form.AppField>
                </div>
                <form.AppField name="groups">
                    {(field) => (
                        <>
                            <button
                                type="button"
                                className="membership"
                                aria-label={t('organize.groups')}
                                onClick={() => setMemberships(true)}
                            >
                                <Folder aria-hidden="true" />
                                <span>
                                    {available
                                        .filter(({ id }) => field.state.value.includes(id))
                                        .map(({ name }) => name)
                                        .join(', ') || t('hosts.ungrouped')}
                                </span>
                                <ChevronRight aria-hidden="true" />
                            </button>
                            {memberships && (
                                <MembershipPicker
                                    groups={available}
                                    value={field.state.value}
                                    close={() => setMemberships(false)}
                                    apply={field.handleChange}
                                />
                            )}
                        </>
                    )}
                </form.AppField>
                {dirty && (
                    <FormActions>
                        <small>{t('organize.local')}</small>
                        <button type="button" onClick={() => form.reset()}>
                            {t('organize.cancel')}
                        </button>
                        <button className="primary" type="submit">
                            {t('organize.details')}
                        </button>
                    </FormActions>
                )}
            </form.Form>
        </form.AppForm>
    );
}
