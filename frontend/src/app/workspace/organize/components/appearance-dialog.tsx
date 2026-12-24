import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { useState } from 'react';
import type { WorkspaceError } from '@/app/workspace/types';
import { FormActions } from '@/components/ui/field/actions';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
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
                initialFocus="input[type=search]"
            >
                <DialogTitle>{t('organize.appearance')}</DialogTitle>
                <div className="form-body">
                    {alias && <code>{alias}</code>}
                    <ColorPicker value={chosenColor} onChange={chooseColor} disabled={saving} />
                    <IconPicker value={chosenIcon} onChange={chooseIcon} disabled={saving} />
                </div>
                <FormActions>
                    {submitted && error && <p role="alert">{t(`organize.errors.${error}`)}</p>}
                    <button type="button" disabled={saving} onClick={close}>
                        {t('organize.cancel')}
                    </button>
                    <ShortcutButton
                        shortcut="save"
                        type="button"
                        disabled={saving}
                        className="primary"
                        onClick={finish}
                    >
                        {t('organize.done')}
                    </ShortcutButton>
                </FormActions>
            </DialogContent>
        </Dialog>
    );
}
