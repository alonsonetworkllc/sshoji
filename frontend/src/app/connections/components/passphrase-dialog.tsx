import { attempt } from '@logosdx/utils';
import { useSelector } from '@tanstack/react-form';
import Joi from 'joi';
import * as m from 'motion/react-m';
import { useState } from 'react';
import { unlockKey } from '@/app/connections/api';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { FormActions } from '@/components/ui/field/actions';
import { useAppForm } from '@/core/form';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

const schema = Joi.object({
    passphrase: Joi.string().required().messages({ '*': 'connections.passphrase.required' }),
}).prefs({ abortEarly: false });

interface Props {
    path: string;
    close: () => void;
    unlocked: () => void;
}

function failure(error: unknown) {
    return error === 'wrong' || error === 'expired' || error === 'unsupported' ? error : 'failed';
}

export function PassphraseDialog({ path, close, unlocked }: Props) {
    const { t } = useLocalize();
    const [error, setError] = useState<ReturnType<typeof failure>>();

    const form = useAppForm({
        defaultValues: { passphrase: '' },
        validators: { onChange: schema, onSubmit: schema },
        onSubmit: async ({ value, formApi }) => {
            setError(undefined);

            const [, reason] = await attempt(() => unlockKey(path, value.passphrase));

            formApi.reset();

            if (reason) return setError(failure(reason));

            unlocked();
        },
    });

    const pending = useSelector(form.store, (state) => state.isSubmitting);

    return (
        <ActionDialog
            title={t('connections.passphrase.title')}
            subtitle={path}
            busy={pending}
            close={close}
            initialFocus="input"
        >
            <form.AppForm>
                <form.Form>
                    <div className="form-body">
                        <p>{t('connections.passphrase.explain')}</p>
                        <form.AppField name="passphrase">
                            {(field) => (
                                <field.TextField label={t('connections.passphrase.label')} type="password" required />
                            )}
                        </form.AppField>
                    </div>
                    <FormActions>
                        {error && <p role="alert">{t(`connections.passphrase.errors.${error}`)}</p>}
                        <m.button type="button" disabled={pending} onClick={close} {...press}>
                            {t('app.cancel')}
                        </m.button>
                        <m.button type="submit" className="primary" disabled={pending} {...press}>
                            {t('connections.passphrase.confirm')}
                        </m.button>
                    </FormActions>
                </form.Form>
            </form.AppForm>
        </ActionDialog>
    );
}
