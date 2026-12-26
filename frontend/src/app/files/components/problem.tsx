import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import * as m from 'motion/react-m';
import { QuestionDialog } from '@/app/connections/components/question-dialog';
import { questionOf } from '@/app/connections/outcome';
import type { Outcome } from '@/app/connections/types';
import { useOutcomeMessage } from '@/app/connections/use-outcome-message';
import type { Pane, Place } from '@/app/files/use-pane';
import { usePlaceName } from '@/app/files/use-place-name';
import type { HostReport } from '@/app/hosts/types';
import type { KeyMappings } from '@/app/workspace/overview/use-workspace';
import { Callout } from '@/components/ui/callout/callout';
import { Hint } from '@/components/ui/tooltip/hint';
import { press } from '@/core/motion';
import { baseName } from '@/core/path';
import { useLocalize } from '@/core/providers';

interface Props {
    pane: Pane;
    problem: Outcome | 'closed';
    place: Place;
    report: HostReport | undefined;
    mappings: KeyMappings;
}

export function PaneProblem({ pane: { open, key }, problem, place, report, mappings }: Props) {
    const { t } = useLocalize();
    const describe = useOutcomeMessage();
    const nameOf = usePlaceName();
    const question = problem === 'closed' ? undefined : questionOf(problem);
    const locked = !!question && 'lockedIdentity' in question;
    const [asking, setAsking] = useState(locked);

    if (problem === 'multipleIdentities') {
        const block = report?.blocks.find(({ aliases }) => aliases.length === 1 && aliases[0] === place.alias);
        const keys = (block && mappings.get(block)) ?? [];
        const paths = new Set(keys.map(({ link }) => link.declared));

        return (
            <div className="pane-message">
                <p>{t('files.chooseKey')}</p>
                {[...paths].map((path) => (
                    <Hint key={path} text={t('files.connectWith', { path })}>
                        <m.button type="button" onClick={() => void open(place, path)} {...press}>
                            <KeyRound aria-hidden="true" />
                            <span>{baseName(path)}</span>
                        </m.button>
                    </Hint>
                ))}
            </div>
        );
    }

    const lost = problem === 'closed';
    let message = lost ? t('files.disconnected', { place: nameOf(place) }) : describe(problem);

    if (question && 'unknownHost' in question) message = t('files.unknownHost');

    return (
        <div className="pane-message">
            <Callout error>{message}</Callout>
            {question && (
                <m.button type="button" onClick={() => setAsking(true)} {...press}>
                    {t(locked ? 'files.enterPassphrase' : 'files.reviewKey')}
                </m.button>
            )}
            <m.button type="button" onClick={() => void open(place, key)} {...press}>
                {t(lost ? 'files.reconnect' : 'files.retry')}
            </m.button>
            {key && (
                <m.button type="button" onClick={() => void open(place)} {...press}>
                    {t('files.chooseAnotherKey')}
                </m.button>
            )}
            {question && asking && (
                <QuestionDialog
                    question={question}
                    close={() => setAsking(false)}
                    answered={() => void open(place, key)}
                />
            )}
        </div>
    );
}
