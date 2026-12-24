import type { MouseEvent } from 'react';
import { Check, X } from 'lucide-react';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { Hint } from '@/components/ui/tooltip/hint';
import './actions.scss';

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
        <div className="inline-actions">
            <Hint text={cancel}>
                <ShortcutButton shortcut="cancel" type="button" aria-label={cancel} onClick={discard}>
                    <X aria-hidden="true" />
                </ShortcutButton>
            </Hint>
            {canSave && (
                <Hint text={save}>
                    <ShortcutButton
                        shortcut="save"
                        type="submit"
                        className="save"
                        aria-label={subject ? `${save}: ${subject}` : save}
                    >
                        <Check aria-hidden="true" />
                    </ShortcutButton>
                </Hint>
            )}
        </div>
    );
}
