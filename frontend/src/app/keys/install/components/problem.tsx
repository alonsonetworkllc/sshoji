import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import * as m from 'motion/react-m';
import { QuestionDialog } from '@/app/connections/components/question-dialog';
import { outcomeKind, questionOf } from '@/app/connections/outcome';
import type { Outcome } from '@/app/connections/types';
import { useOutcomeMessage } from '@/app/connections/use-outcome-message';
import type { InstallProblem } from '@/app/keys/install/types';
import { Callout } from '@/components/ui/callout/callout';
import { FormActions } from '@/components/ui/field/actions';
import { Hint } from '@/components/ui/tooltip/hint';
import { press } from '@/core/motion';
import { baseName } from '@/core/path';
import { useLocalize } from '@/core/providers';

interface Props {
    problem: InstallProblem;
    /** The key chosen to sign in with. */
    identity: string | null;
    /** The keys this host can sign in with. */
    identities: string[];
    close: () => void;
    open: (identity: string | null) => void;
}

export function Problem({ problem, identity, identities, close, open }: Props) {
    const { t } = useLocalize();
    const describe = useOutcomeMessage();
    const outcome = 'connection' in problem ? problem.connection : undefined;
    const [dismissed, setDismissed] = useState<Outcome>();
    const question = outcome === dismissed ? undefined : questionOf(outcome);
    const stale = !!outcome && outcomeKind(outcome) === 'stale';
    const choosing = outcome === 'multipleIdentities';

    return (
        <>
            <div className="form-body">
                {choosing && (
                    <>
                        <p>{t('keyInstall.signIn')}</p>
                        <div className="choices">
                            {identities.map((path) => (
                                <Hint key={path} text={t('keyInstall.signInWith', { path })}>
                                    <m.button type="button" onClick={() => open(path)} {...press}>
                                        <KeyRound aria-hidden="true" />
                                        <span>{baseName(path)}</span>
                                    </m.button>
                                </Hint>
                            ))}
                        </div>
                    </>
                )}
                {!choosing && (
                    <Callout error>
                        {'install' in problem
                            ? t(`keyInstall.errors.${problem.install}`)
                            : describe(problem.connection)}
                    </Callout>
                )}
            </div>
            <FormActions>
                <m.button type="button" onClick={close} {...press}>
                    {t('app.cancel')}
                </m.button>
                {!choosing && !stale && identity && (
                    <m.button type="button" onClick={() => open(null)} {...press}>
                        {t('files.chooseAnotherKey')}
                    </m.button>
                )}
                {!choosing && !stale && (
                    <m.button type="button" className="primary" onClick={() => open(identity)} {...press}>
                        {t('keyInstall.retry')}
                    </m.button>
                )}
            </FormActions>
            {question && (
                <QuestionDialog
                    question={question}
                    close={() => setDismissed(outcome)}
                    answered={() => open(identity)}
                />
            )}
        </>
    );
}
