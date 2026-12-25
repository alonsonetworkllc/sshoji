import { useSelector } from '@tanstack/react-form';
import * as m from 'motion/react-m';
import { forwardSchema, portOwner } from '@/app/connections/forwards/rules';
import type { Controls } from '@/app/workspace/organize/use-organize';
import type { Forward, Machine, WorkspaceError } from '@/app/workspace/types';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { FormActions } from '@/components/ui/field/actions';
import { SwitchField } from '@/components/ui/field/switch';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { useAppForm } from '@/core/form';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface Props {
    machine: Machine;
    machines: Machine[];
    forward: Forward | null;
    saving: boolean;
    error: WorkspaceError | null;
    save: Controls['save'];
    close: () => void;
}

export function ForwardDialog({ machine, machines, forward, saving, error, save, close }: Props) {
    const { t } = useLocalize();
    const previousPort = forward?.listenPort ?? null;

    const form = useAppForm({
        defaultValues: {
            listenPort: forward ? String(forward.listenPort) : '',
            targetHost: forward?.targetHost ?? 'localhost',
            targetPort: forward ? String(forward.targetPort) : '',
            label: forward?.label ?? '',
            openToNetwork: forward?.openToNetwork ?? false,
        },
        validators: { onChange: forwardSchema, onSubmit: forwardSchema },
        onSubmit: ({ value }) => {
            if (saving || owner) return;

            save(
                {
                    type: 'save_forward',
                    id: machine.id,
                    previousPort,
                    listenPort: Number(value.listenPort),
                    targetHost: value.targetHost.trim(),
                    targetPort: Number(value.targetPort),
                    label: value.label.trim(),
                    openToNetwork: value.openToNetwork,
                },
                close,
            );
        },
    });

    const port = useSelector(form.store, ({ values }) => Number(values.listenPort));
    const owner = port === previousPort ? undefined : portOwner(machines, port);

    return (
        <ActionDialog
            title={forward ? t('forwards.edit', { port: forward.listenPort }) : t('forwards.add')}
            subtitle={machine.alias}
            busy={saving}
            close={close}
            initialFocus="input"
        >
            <form.AppForm>
                <form.Form>
                    <div className="form-body">
                        <fieldset className="form-fields" disabled={saving}>
                            <form.AppField name="listenPort">
                                {(field) => (
                                    <field.TextField
                                        label={t('forwards.listenPort')}
                                        type="number"
                                        inputMode="numeric"
                                        required
                                    />
                                )}
                            </form.AppField>
                            <form.AppField name="targetHost">
                                {(field) => (
                                    <field.TextField
                                        label={t('forwards.targetHost')}
                                        description={t('forwards.targetHostHelp')}
                                        required
                                    />
                                )}
                            </form.AppField>
                            <form.AppField name="targetPort">
                                {(field) => (
                                    <field.TextField
                                        label={t('forwards.targetPort')}
                                        type="number"
                                        inputMode="numeric"
                                        required
                                    />
                                )}
                            </form.AppField>
                            <form.AppField name="label">
                                {(field) => <field.TextField label={t('forwards.label')} />}
                            </form.AppField>
                            <form.AppField name="openToNetwork">
                                {() => (
                                    <SwitchField
                                        label={t('forwards.openToNetwork')}
                                        description={t('forwards.openToNetworkHelp')}
                                    />
                                )}
                            </form.AppField>
                        </fieldset>
                        {owner && <p role="alert">{t('forwards.taken', { port, alias: owner.alias })}</p>}
                        {!owner && error && (
                            <p role="alert">
                                {t(error === 'conflict' ? 'forwards.conflict' : `organize.errors.${error}`)}
                            </p>
                        )}
                    </div>
                    <FormActions>
                        <m.button type="button" disabled={saving} onClick={close} {...press}>
                            {t('app.cancel')}
                        </m.button>
                        <ShortcutButton shortcut="save" type="submit" className="primary" disabled={saving || !!owner}>
                            {t(saving ? 'organize.saving' : 'forwards.save')}
                        </ShortcutButton>
                    </FormActions>
                </form.Form>
            </form.AppForm>
        </ActionDialog>
    );
}
