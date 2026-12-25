import { PlugZap } from 'lucide-react';
import { ProbeButton } from '@/app/connections/components/probe-button';
import { forwardTarget } from '@/app/connections/forwards/rules';
import type { ForwardTest } from '@/app/connections/types';
import { useProbe } from '@/app/connections/use-probe';
import type { Forward } from '@/app/workspace/types';
import { useLocalize } from '@/core/providers';

export function TestForward({ revision, forward }: { revision: string; forward: Forward }) {
    const { t } = useLocalize();
    const { listenPort: port, targetHost: host } = forward;
    const probe = useProbe<ForwardTest>('test_forward', { revision, listenPort: port });
    const { result, pending } = probe;
    const target = forwardTarget(forward);
    let message = t(`forwards.tests.${result ?? 'hint'}`, { target, host });

    if (pending) message = t('forwards.tests.pending', { target });

    return (
        <ProbeButton
            probe={probe}
            state={result ?? 'test'}
            idle={PlugZap}
            label={t('forwards.test', { port })}
            message={message}
            plain
        />
    );
}
