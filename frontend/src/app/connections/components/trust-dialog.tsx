import { trustServer } from '@/app/connections/api';
import type { ServerKey } from '@/app/connections/types';
import { useKeyDecision } from '@/app/connections/use-key-decision';
import { ConfirmDialog } from '@/components/templates/action-dialog/confirm-dialog';
import { useLocalize } from '@/core/providers';

interface Props {
    server: ServerKey;
    close: () => void;
    trusted: () => void;
}

export function TrustDialog({ server: { address, algorithm, fingerprint }, close, trusted }: Props) {
    const { t } = useLocalize();
    const { error, saving, confirm } = useKeyDecision(() => trustServer(address, fingerprint), trusted);

    return (
        <ConfirmDialog
            title={t('connections.trust.title')}
            confirm={t('connections.trust.confirm')}
            onConfirm={confirm}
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
