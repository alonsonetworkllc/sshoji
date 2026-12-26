import Joi from 'joi';
import * as m from 'motion/react-m';
import { useState } from 'react';
import { createFolder, renameItem } from '@/app/files/api';
import { childPath } from '@/app/files/rules';
import type { FileError } from '@/app/files/types';
import type { Pane } from '@/app/files/use-pane';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { Callout } from '@/components/ui/callout/callout';
import { FormActions } from '@/components/ui/field/actions';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { useAppForm } from '@/core/form';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

const schema = Joi.object({
    name: Joi.string()
        .required()
        .pattern(/^(?!\.{1,2}$)[^/]*[^/\s][^/]*$/)
        .messages({ '*': 'files.errors.name' }),
});

export interface Naming {
    folder: string;
    /** The name to change. Without it, the name is for a new folder. */
    current?: string;
}

interface Props extends Naming {
    pane: Pane;
    close: () => void;
}

export function NameDialog({ pane, folder, current, close }: Props) {
    const { t } = useLocalize();
    const [saving, setSaving] = useState(false);
    const [ssh, setSsh] = useState(false);
    const [error, setError] = useState<FileError>();
    const { location } = pane;

    const form = useAppForm({
        defaultValues: { name: current ?? '' },
        validators: { onChange: schema, onSubmit: schema },
        onSubmit: async ({ value: { name } }) => {
            if (!location || saving) return;

            setSaving(true);
            setError(undefined);

            const result = await (current === undefined
                ? createFolder(location.id, { folder, name }, ssh)
                : renameItem(location.id, { folder, name: current }, name, ssh));

            setSaving(false);

            if (result === 'confirm') return setSsh(true);

            if (result === 'done') {
                pane.showItem(folder, name);

                return close();
            }

            // Reading the folder shows that the connection is gone and offers to reconnect.
            if (result === 'closed') pane.reload();

            setError(result);
        },
    });

    return (
        <ActionDialog
            title={t(current === undefined ? 'files.newFolder' : 'files.rename')}
            subtitle={current === undefined ? folder : childPath(folder, current)}
            busy={saving}
            close={close}
            initialFocus="input"
        >
            <form.AppForm>
                <form.Form>
                    <div className="form-body">
                        {ssh && <Callout>{t('files.sshChange')}</Callout>}
                        <fieldset disabled={saving}>
                            <form.AppField name="name">
                                {(field) => <field.TextField label={t('files.name')} required />}
                            </form.AppField>
                        </fieldset>
                    </div>
                    <FormActions>
                        {error && <p role="alert">{t(`files.errors.${error}`)}</p>}
                        <m.button type="button" disabled={saving} onClick={close} {...press}>
                            {t('app.cancel')}
                        </m.button>
                        <ShortcutButton shortcut="save" type="submit" className="primary" disabled={saving}>
                            {t(current === undefined ? 'files.create' : 'files.rename')}
                        </ShortcutButton>
                    </FormActions>
                </form.Form>
            </form.AppForm>
        </ActionDialog>
    );
}
