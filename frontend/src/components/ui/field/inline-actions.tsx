import type { MouseEvent } from 'react';
import { Check, X } from 'lucide-react';
import * as m from 'motion/react-m';
import { Hint } from '@/components/ui/tooltip/hint';
import { press } from '@/core/motion';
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
                <m.button type="button" aria-label={cancel} onClick={discard} {...press}>
                    <X aria-hidden="true" />
                </m.button>
            </Hint>
            {canSave && (
                <Hint text={save}>
                    <m.button
                        type="submit"
                        className="save"
                        aria-label={subject ? `${save}: ${subject}` : save}
                        {...press}
                    >
                        <Check aria-hidden="true" />
                    </m.button>
                </Hint>
            )}
        </div>
    );
}
