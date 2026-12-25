import * as m from 'motion/react-m';
import { useState } from 'react';
import type { WorkspaceError } from '@/app/workspace/types';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { FormActions } from '@/components/ui/field/actions';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { ColorPicker } from './color-picker';
import { IconPicker } from './icon-picker';

interface Props {
    alias?: string;
    icon: string;
    color?: string;
    close: () => void;
    apply: (icon: string, color: string) => void;
    saving?: boolean;
    error?: WorkspaceError | null;
}

export function AppearanceDialog({ alias, icon, color = '', close, apply, saving, error }: Props) {
    const { t } = useLocalize();
    const [chosenIcon, chooseIcon] = useState(icon);
    const [chosenColor, chooseColor] = useState(color);
    const [submitted, setSubmitted] = useState(false);

    function finish() {
        if (chosenIcon === icon && chosenColor === color) return close();

        setSubmitted(true);
        apply(chosenIcon, chosenColor);
    }

    return (
        <ActionDialog
            title={t('organize.appearance')}
            subtitle={alias}
            busy={saving}
            close={close}
            initialFocus="input[type=search]"
        >
            <div className="form-body">
                <ColorPicker value={chosenColor} onChange={chooseColor} disabled={saving} />
                <IconPicker value={chosenIcon} onChange={chooseIcon} disabled={saving} />
            </div>
            <FormActions>
                {submitted && error && <p role="alert">{t(`organize.errors.${error}`)}</p>}
                <m.button type="button" disabled={saving} onClick={close} {...press}>
                    {t('app.cancel')}
                </m.button>
                <ShortcutButton shortcut="save" type="button" disabled={saving} className="primary" onClick={finish}>
                    {t('organize.done')}
                </ShortcutButton>
            </FormActions>
        </ActionDialog>
    );
}
