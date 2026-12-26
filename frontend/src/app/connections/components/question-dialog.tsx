import { PassphraseDialog } from '@/app/connections/components/passphrase-dialog';
import { ReplaceKeyDialog } from '@/app/connections/components/replace-key-dialog';
import { TrustDialog } from '@/app/connections/components/trust-dialog';
import type { Question } from '@/app/connections/types';

interface Props {
    question: Question;
    close: () => void;
    /** Rust now has what it needed, so the same connection can be tried again. */
    answered: () => void;
}

export function QuestionDialog({ question, close, answered }: Props) {
    function done() {
        close();
        answered();
    }

    if ('unknownHost' in question) return <TrustDialog server={question.unknownHost} close={close} trusted={done} />;

    if ('changedHostKey' in question) {
        return <ReplaceKeyDialog server={question.changedHostKey} close={close} replaced={done} />;
    }

    return <PassphraseDialog path={question.lockedIdentity} close={close} unlocked={done} />;
}
