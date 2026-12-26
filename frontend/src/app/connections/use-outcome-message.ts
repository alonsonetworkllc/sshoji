import type { Outcome } from '@/app/connections/types';
import { useLocalize } from '@/core/providers';

export function useOutcomeMessage() {
    const { t } = useLocalize();

    function describe(outcome: Outcome): string {
        if (typeof outcome === 'string') return t(`connections.${outcome}`);

        if ('unknownHost' in outcome) return t('connections.unknownHost');

        if ('changedHostKey' in outcome) return t('connections.changedHostKey');

        if ('lockedIdentity' in outcome) return t('connections.lockedIdentity', { path: outcome.lockedIdentity });

        if ('jump' in outcome)
            return `${t('connections.jump', { server: outcome.jump.server })} ${describeJump(outcome.jump.problem)}`;

        return `${t('connections.unsupportedDirective')} ${outcome.unsupportedDirective}`;
    }

    /** The user cannot choose a key or a user for a jump server here, only in its configuration. */
    function describeJump(problem: Outcome) {
        switch (problem) {
            case 'missingUser':
            case 'missingIdentity':
            case 'multipleIdentities':
                return t(`connections.jumpProblems.${problem}`);
            default:
                return describe(problem);
        }
    }

    return describe;
}
