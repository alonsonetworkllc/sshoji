import type { MouseEvent } from 'react';
import { Check, X } from 'lucide-react';
import { IconButton } from '@/components/ui/button/icon-button';

interface Props {
    cancel: string;
    save: string;
    subject?: string;
    canSave?: boolean;
    onCancel: () => void;
}

export function InlineActions({ cancel, save, subject, canSave = true, onCancel }: Props) {
    // Canceling removes these buttons, so return focus to the field first.
    function discard(event: MouseEvent<HTMLButtonElement>) {
        event.currentTarget.form?.querySelector('textarea')?.focus();
        onCancel();
    }

    return (
        <div className="icon-actions">
            <IconButton label={cancel} shortcut="cancel" onClick={discard}>
                <X aria-hidden="true" />
            </IconButton>
            {canSave && (
                <IconButton
                    label={subject ? `${save}: ${subject}` : save}
                    hint={save}
                    shortcut="save"
                    type="submit"
                    className="accent"
                >
                    <Check aria-hidden="true" />
                </IconButton>
            )}
        </div>
    );
}
