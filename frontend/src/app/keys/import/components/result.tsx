import * as m from 'motion/react-m';
import type { ImportResult } from '@/app/keys/types';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { useResult } from '../use-result';
import { NameForm } from './name-form';

interface ResultProps {
    initial: ImportResult;
    refreshKeys: () => void;
    dismiss: () => void;
}

export function Result({ initial, refreshKeys, dismiss }: ResultProps) {
    const { t } = useLocalize();
    const { result, pending, conflict, reusable, resolve, reuse } = useResult(initial, refreshKeys);

    return (
        <div role="group" aria-label={result.source} aria-busy={pending}>
            <div>
                <code>
                    <bdi>{result.source}</bdi>
                </code>
                <strong>{t(`keys.result.${result.status}`)}</strong>
                {result.destination && (
                    <code>
                        <bdi>{result.destination}</bdi>
                    </code>
                )}
                {result.fingerprint && <code>{result.fingerprint}</code>}
            </div>
            {conflict && <NameForm resolve={resolve} pending={pending} />}
            {reusable && (
                <m.button type="button" disabled={pending} onClick={reuse} {...press}>
                    {t('keys.reuse')}
                </m.button>
            )}
            <m.button type="button" disabled={pending} onClick={dismiss} {...press}>
                {t(conflict ? 'keys.cancelImport' : 'keys.dismissImport')}
            </m.button>
        </div>
    );
}
