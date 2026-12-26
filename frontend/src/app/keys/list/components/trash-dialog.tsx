import { Fragment, useEffect, useState } from 'react';
import { attempt } from '@logosdx/utils';
import { trashKeys } from '@/app/keys/api';
import type { KeyEntry } from '@/app/keys/types';
import { ConfirmDialog } from '@/components/templates/action-dialog/confirm-dialog';
import { useLocalize } from '@/core/providers';

export interface TrashRequest {
    entries: KeyEntry[];
    /** Chosen keys that a host uses. They stay. */
    linked: KeyEntry[];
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

export function TrashDialog({ request: { entries, linked, preview }, close, refresh }: Props) {
    const { t } = useLocalize();
    const many = entries.length > 1;
    const [partial, setPartial] = useState(false);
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

        const [, reason] = await attempt(() => trashKeys(token));

        if (reason) {
            // The keys move one at a time, so a later one can fail after others moved.
            if (many) {
                setPartial(true);
                refresh();
            }

            setToken(undefined);
            setMoving(false);
            setError(failure(reason));

            return;
        }

        close();
        refresh();
    }

    return (
        <ConfirmDialog
            title={t(many ? 'keyList.trashManyTitle' : 'keyList.trashTitle', { count: entries.length })}
            confirm={t('keyList.trash')}
            onConfirm={token ? confirm : undefined}
            busy={moving}
            close={close}
            message={
                <>
                    {error && (
                        <p role="alert">
                            {t(`keyList.trashErrors.${error}`)} {partial && t('keyList.trashManyFailed')}
                        </p>
                    )}
                    {preview && !error && (
                        <p role="status">
                            {!token && t('keyList.trashReview')}
                            {token && t(many ? 'keyList.trashManyWarning' : 'keyList.trashWarning')}
                        </p>
                    )}
                </>
            }
        >
            {entries.map(({ path, fingerprint }) => (
                <Fragment key={path}>
                    <code>{path}</code>
                    {fingerprint && <small>{fingerprint}</small>}
                </Fragment>
            ))}
            {preview && linked.length > 0 && <p>{t('keyList.trashStays')}</p>}
            {linked.map(({ path, links }) => (
                <Fragment key={path}>
                    <code>{path}</code>
                    {!preview && <p>{t('keyList.trashLinked')}</p>}
                    <ul>
                        {[...new Set(links.map((link) => link.alias))].map((alias) => (
                            <li key={alias}>{alias}</li>
                        ))}
                    </ul>
                </Fragment>
            ))}
        </ConfirmDialog>
    );
}
