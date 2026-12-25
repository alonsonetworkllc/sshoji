import { ArrowRight, Laptop, Server } from 'lucide-react';
import { forwardTarget } from '@/app/connections/forwards/rules';
import type { Forward } from '@/app/workspace/types';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';
import '../style.scss';

/** Both ends of a port forward, each marked with the computer that sees it. */
export function ForwardRoute({ forward }: { forward: Forward }) {
    const { t } = useLocalize();
    const { listenPort, openToNetwork } = forward;
    const here = t(openToNetwork ? 'forwards.hereOpen' : 'forwards.here');

    return (
        <div className="forward-route" dir="ltr">
            <Hint text={here}>
                <span tabIndex={0}>
                    <Laptop role="img" aria-label={here} />
                    <code>
                        {openToNetwork ? '0.0.0.0' : 'localhost'}:{listenPort}
                    </code>
                </span>
            </Hint>
            <ArrowRight aria-hidden="true" />
            <Hint text={t('forwards.there')}>
                <span tabIndex={0}>
                    <Server role="img" aria-label={t('forwards.there')} />
                    <code>{forwardTarget(forward)}</code>
                </span>
            </Hint>
        </div>
    );
}
