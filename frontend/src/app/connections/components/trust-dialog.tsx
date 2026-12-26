import { useState } from 'react';
import { attempt } from '@logosdx/utils';
import { trustServer } from '@/app/connections/api';
import type { ServerKey } from '@/app/connections/types';
import { ConfirmDialog } from '@/components/templates/action-dialog/confirm-dialog';
import { useLocalize } from '@/core/providers';

interface Props {
    server: ServerKey;
    close: () => void;
    trusted: () => void;
}

function failure(error: unknown) {
    return error === 'expired' || error === 'changed' ? error : 'failed';
}

export function TrustDialog({ server: { address, algorithm, fingerprint }, close, trusted }: Props) {
    const { t } = useLocalize();
    const [error, setError] = useState<ReturnType<typeof failure>>();
    const [saving, setSaving] = useState(false);

    async function confirm() {
        if (saving) return;

        setSaving(true);

        const [, reason] = await attempt(() => trustServer(address, fingerprint));

        setSaving(false);

        if (reason) return setError(failure(reason));

        close();
        trusted();
    }

    return (
        <ConfirmDialog
            title={t('connections.trust.title')}
            confirm={t('connections.trust.confirm')}
            onConfirm={error ? undefined : confirm}
            busy={saving}
            close={close}
            message={error && <p role="alert">{t(`connections.trust.errors.${error}`)}</p>}
        >
            <p>{t('connections.trust.explain')}</p>
            <code dir="ltr">{address}</code>
            <small>{algorithm}</small>
            <code dir="ltr">{fingerprint}</code>
            <p>{t('connections.trust.effect')}</p>
        </ConfirmDialog>
    );
}
