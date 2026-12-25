import { PlugZap } from 'lucide-react';
import { ProbeButton } from '@/app/connections/components/probe-button';
import type { Outcome } from '@/app/connections/types';
import type { BlockRequest } from '@/app/hosts/types';
import { useLocalize } from '@/core/providers';
import { useOutcomeMessage } from './use-outcome-message';
import { useProbe } from './use-probe';

type Target = { revision: string; row: number; path?: string } | { draft: BlockRequest };

export function TestConnection(target: Target) {
    const { t } = useLocalize();
    const describe = useOutcomeMessage();

    const [command, input] =
        'draft' in target
            ? ['test_host_draft', { session: target.draft }]
            : ['test_connection', { revision: target.revision, row: target.row, path: target.path ?? null }];

    const probe = useProbe<Outcome>(command, input);
    const { result, pending } = probe;
    const inCard = 'path' in target && !!target.path;
    const label = t('draft' in target ? 'connections.testDraft' : 'connections.test');
    let message = result ? describe(result) : label;

    if (pending) message = t('connections.pending');

    if (result === 'multipleIdentities' && 'draft' in target) message = t('connections.multipleIdentitiesDraft');

    return (
        <ProbeButton
            probe={probe}
            state={typeof result === 'object' ? 'unsupportedDirective' : (result ?? 'test')}
            idle={PlugZap}
            label={label}
            message={message}
            side={inCard ? 'top' : 'bottom'}
        />
    );
}
