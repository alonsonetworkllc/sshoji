import type { ReactNode } from 'react';
import { ForwardRoute } from '@/app/connections/forwards/components/forward-route';
import { isOn } from '@/app/connections/forwards/rules';
import { useToggle } from '@/app/connections/forwards/use-toggle';
import type { ForwardStatus } from '@/app/connections/types';
import type { Forward } from '@/app/workspace/types';
import { Toggle } from '@/components/ui/field/toggle';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';

interface Props {
    forward: Forward;
    status?: ForwardStatus;
    revision: string;
    /** Names the host where the list covers more than one. */
    host?: ReactNode;
    /** The buttons at the end of the row. */
    children: ReactNode;
}

export function ForwardRow({ forward, status, revision, host, children }: Props) {
    const { t } = useLocalize();
    const { error, toggle } = useToggle(revision, forward.listenPort);
    const state = status?.state ?? 'off';
    const starting = state === 'starting';
    const on = !!status && isOn(status);
    const failure = status?.reason && t(`forwards.failures.${status.reason}`);
    const stateText = failure || t(`forwards.states.${state}`);

    return (
        <div className="forward">
            <Hint text={t(on ? 'forwards.stop' : 'forwards.start')}>
                <Toggle
                    checked={on}
                    aria-label={t('forwards.toggle', { port: forward.listenPort })}
                    aria-busy={starting}
                    onCheckedChange={(next) => void toggle(next)}
                />
            </Hint>
            <Hint text={stateText}>
                <span className="forward-state" data-state={state} role="img" aria-label={stateText} tabIndex={0} />
            </Hint>
            <div>
                {forward.label && <strong>{forward.label}</strong>}
                {host}
                <ForwardRoute forward={forward} />
                {starting && <small role="status">{stateText}</small>}
                {failure && <small role="alert">{failure}</small>}
                {error && <small role="alert">{t(`connections.errors.${error}`)}</small>}
            </div>
            <div className="icon-actions">{children}</div>
        </div>
    );
}
