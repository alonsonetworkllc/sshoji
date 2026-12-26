import type { Outcome, Question } from '@/app/connections/types';

/** The part of an outcome the user can answer, if any. */
export function questionOf(outcome: Outcome | undefined): Question | undefined {
    if (typeof outcome !== 'object') return;

    if ('unknownHost' in outcome || 'changedHostKey' in outcome || 'lockedIdentity' in outcome) return outcome;
}

/** The name of an outcome without its details. A jump server has the kind of its own problem. */
export function outcomeKind(outcome: Outcome) {
    if (typeof outcome === 'string') return outcome;

    if ('jump' in outcome) return outcomeKind(outcome.jump.problem);

    if ('unknownHost' in outcome) return 'unknownHost';

    if ('changedHostKey' in outcome) return 'changedHostKey';

    return 'lockedIdentity' in outcome ? 'lockedIdentity' : 'unsupportedDirective';
}
