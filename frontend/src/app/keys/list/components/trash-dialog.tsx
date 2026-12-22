import { useEffect, useState } from 'react';
import { attempt } from '@logosdx/utils';
import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { trashKey } from '@/app/keys/api';
import type { KeyEntry } from '@/app/keys/types';
import { FormActions } from '@/components/ui/field/actions';
import { useLocalize } from '@/core/providers';
import './trash-dialog.scss';

export interface TrashRequest {
    entry: KeyEntry;
    preview?: Promise<readonly [string | null | undefined, unknown]>;
}

interface Props {
    request: TrashRequest;
    close: () => void;
    refresh: () => void;
}

function failure(error: unknown) {
    switch (error) {
        case 'busy':
        case 'outside':
        case 'assigned':
        case 'changed':
        case 'incomplete':
        case 'unsafe':
        case 'unavailable':
            return error;
        default:
            return 'failed';
    }
}

export function TrashDialog({ request: { entry, preview }, close, refresh }: Props) {
    const { t } = useLocalize();
    const [token, setToken] = useState<string>();
    const [error, setError] = useState<ReturnType<typeof failure>>();
    const [moving, setMoving] = useState(false);

    useEffect(() => {
        void preview?.then(([id, reason]) => {
            if (id) setToken(id);
            else setError(failure(reason));
        });
    }, [preview]);

    async function confirm() {
        if (!token || moving) return;

        setMoving(true);

        const [, reason] = await attempt(() => trashKey(token));

        if (reason) {
            setToken(undefined);
            setMoving(false);
            setError(failure(reason));

            return;
        }

        close();
        refresh();
    }

    return (
        <Dialog
            open
            container={document.body}
            onOpenChange={(open) => {
                if (!open && !moving) close();
            }}
        >
            <DialogBackdrop className="trash-shade" />
            <DialogContent
                className="trash-review action-dialog"
                inline={!('showPopover' in HTMLElement.prototype)}
                initialFocus=".cancel"
            >
                <DialogTitle>{t('keyList.trashTitle')}</DialogTitle>
                <div className="form-body">
                    <code>{entry.path}</code>
                    {entry.fingerprint && <small>{entry.fingerprint}</small>}
                    {!preview && (
                        <>
                            <p>{t('keyList.trashLinked')}</p>
                            <ul>
                                {[...new Set(entry.links.map((link) => link.alias))].map((alias) => (
                                    <li key={alias}>{alias}</li>
                                ))}
                            </ul>
                        </>
                    )}
                </div>
                <FormActions>
                    {error && <p role="alert">{t(`keyList.trashErrors.${error}`)}</p>}
                    {preview && !error && (
                        <p role="status">{t(token ? 'keyList.trashWarning' : 'keyList.trashReview')}</p>
                    )}
                    <button type="button" className="cancel" disabled={moving} onClick={close}>
                        {t('keyList.cancel')}
                    </button>
                    {token && (
                        <button type="button" className="danger" disabled={moving} onClick={confirm}>
                            {t('keyList.trash')}
                        </button>
                    )}
                </FormActions>
            </DialogContent>
        </Dialog>
    );
}
