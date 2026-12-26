import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import * as m from 'motion/react-m';
import { TrustDialog } from '@/app/connections/components/trust-dialog';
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

export function PaneProblem({ pane: { open }, problem, place, report, mappings }: Props) {
    const { t } = useLocalize();
    const describe = useOutcomeMessage();
    const nameOf = usePlaceName();
    const [reviewing, setReviewing] = useState(false);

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

    if (typeof problem === 'object' && 'unknownHost' in problem) {
        return (
            <div className="pane-message">
                <Callout error>{t('files.unknownHost')}</Callout>
                <m.button type="button" onClick={() => setReviewing(true)} {...press}>
                    {t('files.reviewKey')}
                </m.button>
                <m.button type="button" onClick={() => void open(place)} {...press}>
                    {t('files.retry')}
                </m.button>
                {reviewing && (
                    <TrustDialog
                        server={problem.unknownHost}
                        close={() => setReviewing(false)}
                        trusted={() => void open(place)}
                    />
                )}
            </div>
        );
    }

    const lost = problem === 'closed';

    return (
        <div className="pane-message">
            <Callout error>{lost ? t('files.disconnected', { place: nameOf(place) }) : describe(problem)}</Callout>
            <m.button type="button" onClick={() => void open(place)} {...press}>
                {t(lost ? 'files.reconnect' : 'files.retry')}
            </m.button>
        </div>
    );
}
