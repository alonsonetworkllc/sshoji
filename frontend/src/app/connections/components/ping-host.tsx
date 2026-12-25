import { Activity } from 'lucide-react';
import { ProbeButton } from '@/app/connections/components/probe-button';
import type { PingOutcome } from '@/app/connections/types';
import { useProbe } from '@/app/connections/use-probe';
import { useLocalize } from '@/core/providers';

export function PingHost({ revision, row }: { revision: string; row: number }) {
    const { t } = useLocalize();
    const probe = useProbe<PingOutcome>('ping_host', { revision, row });
    const { result, pending } = probe;
    let message = t('connections.pingHint');

    if (typeof result === 'string') message = t(`connections.${result}`);

    if (typeof result === 'object') message = t('connections.reachable', { ms: result.reachable });

    if (pending) message = t('connections.pinging');

    return (
        <ProbeButton
            probe={probe}
            state={typeof result === 'object' ? 'success' : (result ?? 'test')}
            idle={Activity}
            label={t('connections.ping')}
            message={message}
        />
    );
}
