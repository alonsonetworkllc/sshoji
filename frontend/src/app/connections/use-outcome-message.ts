import type { Outcome } from '@/app/connections/types';
import { useLocalize } from '@/core/providers';

export function useOutcomeMessage() {
    const { t } = useLocalize();

    return (outcome: Outcome) => {
        if (typeof outcome === 'string') return t(`connections.${outcome}`);

        return `${t('connections.unsupportedDirective')} ${outcome.unsupportedDirective}`;
    };
}
