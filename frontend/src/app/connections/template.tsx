import { useState, type ComponentProps } from 'react';
import { PlugZap } from 'lucide-react';
import { ProbeButton } from '@/app/connections/components/probe-button';
import { TrustDialog } from '@/app/connections/components/trust-dialog';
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
    const [dismissed, setDismissed] = useState<Outcome>();
    const unknown = typeof result === 'object' && 'unknownHost' in result ? result.unknownHost : undefined;
    const asking = unknown && result !== dismissed;
    const inCard = 'path' in target && !!target.path;
    const label = t('draft' in target ? 'connections.testDraft' : 'connections.test');
    let message = result ? describe(result) : label;

    if (pending) message = t('connections.pending');

    if (result === 'multipleIdentities' && 'draft' in target) message = t('connections.multipleIdentitiesDraft');

    let state: ComponentProps<typeof ProbeButton>['state'] = 'test';

    if (typeof result === 'string') state = result;
    else if (result) state = unknown ? 'unknownHost' : 'unsupportedDirective';

    return (
        <>
            <ProbeButton
                probe={asking ? { ...probe, open: false } : probe}
                state={state}
                idle={PlugZap}
                label={label}
                message={message}
                side={inCard ? 'top' : 'bottom'}
            />
            {asking && (
                <TrustDialog server={unknown} close={() => setDismissed(result)} trusted={() => void probe.run()} />
            )}
        </>
    );
}
