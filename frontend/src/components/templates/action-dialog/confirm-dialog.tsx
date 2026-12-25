import * as m from 'motion/react-m';
import type { ReactNode } from 'react';
import { FormActions } from '@/components/ui/field/actions';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { ActionDialog } from './action-dialog';

interface Props {
    title: string;
    confirm: string;
    /** Without it there is nothing to confirm yet, so only Cancel shows. */
    onConfirm?: () => void;
    busy?: boolean;
    close: () => void;
    message?: ReactNode;
    children: ReactNode;
}

export function ConfirmDialog({ title, confirm, onConfirm, busy, close, message, children }: Props) {
    const { t } = useLocalize();

    return (
        <ActionDialog title={title} busy={busy} close={close} initialFocus=".cancel">
            <div className="form-body">{children}</div>
            <FormActions>
                {message}
                <m.button type="button" className="cancel" disabled={busy} onClick={close} {...press}>
                    {t('app.cancel')}
                </m.button>
                {onConfirm && (
                    <m.button type="button" className="danger" disabled={busy} onClick={onConfirm} {...press}>
                        {confirm}
                    </m.button>
                )}
            </FormActions>
        </ActionDialog>
    );
}
