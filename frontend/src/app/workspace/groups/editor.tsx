import { useSelector } from '@tanstack/react-form';
import Joi from 'joi';
import * as m from 'motion/react-m';
import { IconPicker } from '@/app/workspace/organize/components/icon-picker';
import { ColorPicker } from '@/app/workspace/organize/components/color-picker';
import type { Group, WorkspaceAction, WorkspaceError } from '@/app/workspace/types';
import { useAppForm } from '@/core/form';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { FormActions } from '@/components/ui/field/actions';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { SwitchField } from '@/components/ui/field/switch';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { useId, useState } from 'react';

const schema = Joi.object({
    name: Joi.string().required().pattern(/\S/).max(80).messages({ '*': 'organize.groupLimit' }),
    color: Joi.string().allow(''),
    icon: Joi.string().allow(''),
    hosts: Joi.boolean(),
    keys: Joi.boolean(),
}).prefs({ abortEarly: false });

interface Props {
    group: Group | null;
    close: () => void;
    onChange: (action: WorkspaceAction, committed: () => void) => void;
    saving?: boolean;
    error?: WorkspaceError | null;
}

const scopes: ('hosts' | 'keys')[] = ['hosts', 'keys'];

export function GroupEditor({ group, close, onChange, saving, error }: Props) {
    const { t } = useLocalize();
    const scopesLabel = useId();
    const [submitted, setSubmitted] = useState(false);

    const form = useAppForm({
        defaultValues: {
            name: group?.name ?? '',
            color: group?.color ?? '',
            icon: group?.icon ?? '',
            hosts: group?.hosts ?? true,
            keys: group?.keys ?? true,
        },
        validators: { onChange: schema, onSubmit: schema },
        onSubmit: ({ value }) => {
            if (saving || (!value.hosts && !value.keys)) return;

            setSubmitted(true);
            onChange({ type: 'save_group', id: group?.id ?? null, ...value, name: value.name.trim() }, close);
        },
    });

    const hasScope = useSelector(form.store, ({ values }) => values.hosts || values.keys);

    return (
        <ActionDialog
            className="group-editor"
            title={t(group ? 'organize.editGroup' : 'organize.newGroup')}
            busy={saving}
            close={close}
            initialFocus="input"
        >
            <form.AppForm>
                <form.Form>
                    <div className="form-body">
                        <fieldset disabled={saving}>
                            <form.AppField name="name">
                                {(field) => <field.TextField label={t('organize.group')} required />}
                            </form.AppField>
                        </fieldset>
                        <form.AppField name="color">
                            {(field) => (
                                <ColorPicker
                                    value={field.state.value}
                                    onChange={field.handleChange}
                                    disabled={saving}
                                />
                            )}
                        </form.AppField>
                        <form.AppField name="icon">
                            {(field) => (
                                <IconPicker value={field.state.value} onChange={field.handleChange} disabled={saving} />
                            )}
                        </form.AppField>
                        <fieldset className="scopes" aria-labelledby={scopesLabel} disabled={saving}>
                            <span id={scopesLabel}>{t('organize.appliesTo')}</span>
                            {scopes.map((name) => (
                                <form.AppField key={name} name={name}>
                                    {() => <SwitchField label={t(`${name}.title`)} />}
                                </form.AppField>
                            ))}
                        </fieldset>
                    </div>
                    <FormActions>
                        {!hasScope && <p role="alert">{t('organize.scopeRequired')}</p>}
                        {submitted && error && <p role="alert">{t(`organize.errors.${error}`)}</p>}
                        <m.button type="button" disabled={saving} onClick={close} {...press}>
                            {t('app.cancel')}
                        </m.button>
                        <ShortcutButton
                            shortcut="save"
                            type="submit"
                            className="primary"
                            disabled={saving || !hasScope}
                        >
                            {t(saving ? 'organize.saving' : 'organize.saveGroup')}
                        </ShortcutButton>
                    </FormActions>
                </form.Form>
            </form.AppForm>
        </ActionDialog>
    );
}
