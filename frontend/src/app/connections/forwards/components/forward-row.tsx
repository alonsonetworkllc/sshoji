import { Pencil } from 'lucide-react';
import { ForwardRoute } from '@/app/connections/forwards/components/forward-route';
import { RemoveForward } from '@/app/connections/forwards/components/remove-forward';
import { TestForward } from '@/app/connections/forwards/components/test-forward';
import { forwardTarget } from '@/app/connections/forwards/rules';
import { useToggle } from '@/app/connections/forwards/use-toggle';
import type { ForwardStatus } from '@/app/connections/types';
import type { Controls } from '@/app/workspace/organize/use-organize';
import type { Forward } from '@/app/workspace/types';
import { IconButton } from '@/components/ui/button/icon-button';
import { Toggle } from '@/components/ui/field/toggle';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';

interface Props {
    id: string;
    forward: Forward;
    status?: ForwardStatus;
    revision: string;
    edit: () => void;
    save: Controls['save'];
}

export function ForwardRow({ id, forward, status, revision, edit, save }: Props) {
    const { t } = useLocalize();
    const { error, toggle } = useToggle(revision, forward.listenPort);
    const state = status?.state ?? 'off';
    const starting = state === 'starting';
    const on = starting || state === 'running';
    const failure = status?.reason && t(`forwards.failures.${status.reason}`);
    const stateText = failure || t(`forwards.states.${state}`);
    const port = forward.listenPort;

    return (
        <div className="forward">
            <Hint text={t(on ? 'forwards.stop' : 'forwards.start')}>
                <Toggle
                    checked={on}
                    aria-label={t('forwards.toggle', { port })}
                    aria-busy={starting}
                    onCheckedChange={(next) => void toggle(next)}
                />
            </Hint>
            <Hint text={stateText}>
                <span className="forward-state" data-state={state} role="img" aria-label={stateText} tabIndex={0} />
            </Hint>
            <div>
                {forward.label && <strong>{forward.label}</strong>}
                <ForwardRoute forward={forward} />
                {starting && <small role="status">{stateText}</small>}
                {failure && <small role="alert">{failure}</small>}
                {error && <small role="alert">{t(`connections.errors.${error}`)}</small>}
            </div>
            <div className="icon-actions">
                <TestForward key={forwardTarget(forward)} revision={revision} forward={forward} />
                <IconButton label={t('forwards.edit', { port })} aria-haspopup="dialog" onClick={edit}>
                    <Pencil aria-hidden="true" />
                </IconButton>
                <RemoveForward id={id} listenPort={port} save={save} />
            </div>
        </div>
    );
}
