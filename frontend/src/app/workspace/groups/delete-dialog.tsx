import { useState } from 'react';
import type { WorkspaceError } from '@/app/workspace/types';
import { ConfirmDialog } from '@/components/templates/action-dialog/confirm-dialog';
import { useLocalize } from '@/core/providers';

interface Props {
    saving?: boolean;
    error?: WorkspaceError | null;
    close: () => void;
    remove: () => void;
}

export function DeleteGroup({ saving, error, close, remove }: Props) {
    const { t } = useLocalize();
    const [submitted, setSubmitted] = useState(false);

    function confirm() {
        setSubmitted(true);
        remove();
    }

    return (
        <ConfirmDialog
            title={t('organize.deleteGroup')}
            confirm={t('organize.confirm')}
            onConfirm={confirm}
            busy={saving}
            close={close}
            message={submitted && error && <p role="alert">{t(`organize.errors.${error}`)}</p>}
        >
            <p>{t('organize.remove')}</p>
        </ConfirmDialog>
    );
}
