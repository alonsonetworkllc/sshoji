import { useSelector } from '@tanstack/react-form';
import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import Joi from 'joi';
import { IconPicker } from '@/app/workspace/organize/components/icon-picker';
import { ColorPicker } from '@/app/workspace/organize/components/color-picker';
import type { Group, WorkspaceAction, WorkspaceError } from '@/app/workspace/types';
import { useAppForm } from '@/core/form';
import { FormActions } from '@/components/ui/field/actions';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { SwitchField } from '@/components/ui/field/switch';
import { useLocalize } from '@/core/providers';
import { useState } from 'react';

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

export function GroupEditor({ group, close, onChange, saving, error }: Props) {
    const { t } = useLocalize();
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
        <Dialog
            open
            container={document.body}
            dismissible={!saving}
            onOpenChange={(open) => {
                if (!open && !saving) close();
            }}
        >
            <DialogBackdrop className="group-shade" />
            <DialogContent
                className="group-editor action-dialog"
                inline={!('showPopover' in HTMLElement.prototype)}
                initialFocus="input"
            >
                <DialogTitle>{t(group ? 'organize.editGroup' : 'organize.newGroup')}</DialogTitle>
                <form.AppForm>
                    <form.Form>
                        <div className="form-body">
                            <fieldset disabled={saving} className="group-name">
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
                                    <IconPicker
                                        value={field.state.value}
                                        onChange={field.handleChange}
                                        disabled={saving}
                                    />
                                )}
                            </form.AppField>
                            <fieldset className="scopes" disabled={saving}>
                                <legend>{t('organize.appliesTo')}</legend>
                                {(['hosts', 'keys'] as const).map((name) => (
                                    <form.AppField key={name} name={name}>
                                        {() => <SwitchField label={t(`${name}.title`)} />}
                                    </form.AppField>
                                ))}
                            </fieldset>
                        </div>
                        <FormActions>
                            {!hasScope && <p role="alert">{t('organize.scopeRequired')}</p>}
                            {submitted && error && <p role="alert">{t(`organize.errors.${error}`)}</p>}
                            <button type="button" disabled={saving} onClick={close}>
                                {t('organize.cancel')}
                            </button>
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
            </DialogContent>
        </Dialog>
    );
}
