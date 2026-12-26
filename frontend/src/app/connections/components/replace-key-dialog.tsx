import { replaceServerKey } from '@/app/connections/api';
import type { ChangedKey } from '@/app/connections/types';
import { useKeyDecision } from '@/app/connections/use-key-decision';
import { ConfirmDialog } from '@/components/templates/action-dialog/confirm-dialog';
import { Callout } from '@/components/ui/callout/callout';
import { useLocalize } from '@/core/providers';

interface Props {
    server: ChangedKey;
    close: () => void;
    replaced: () => void;
}

export function ReplaceKeyDialog({ server: { address, algorithm, fingerprint, saved }, close, replaced }: Props) {
    const { t } = useLocalize();
    const { error, saving, confirm } = useKeyDecision(() => replaceServerKey(address, fingerprint), replaced);

    return (
        <ConfirmDialog
            title={t('connections.replace.title')}
            confirm={t('connections.replace.confirm')}
            onConfirm={confirm}
            busy={saving}
            close={close}
            message={error && <p role="alert">{t(`connections.replace.errors.${error}`)}</p>}
        >
            <Callout error>{t('connections.replace.warning')}</Callout>
            <code dir="ltr">{address}</code>
            <p>{t('connections.replace.saved')}</p>
            {saved.map((key) => (
                <div key={key.fingerprint}>
                    <small>{key.algorithm}</small> <code dir="ltr">{key.fingerprint}</code>
                </div>
            ))}
            <p>{t('connections.replace.presented')}</p>
            <div>
                <small>{algorithm}</small> <code dir="ltr">{fingerprint}</code>
            </div>
            <p>{t('connections.replace.effect')}</p>
        </ConfirmDialog>
    );
}
