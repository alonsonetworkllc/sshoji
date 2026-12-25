import { CircleCheck, CircleX, Clock3, Hourglass, PlugZap, ShieldAlert, TriangleAlert } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { useOutcomeMessage } from './use-outcome-message';
import { useTestConnection, type Target } from './use-test-connection';
import './style.scss';

const icons = {
    test: PlugZap,
    pending: Hourglass,
    success: CircleCheck,
    stale: TriangleAlert,
    unsupported: TriangleAlert,
    unsupportedDirective: TriangleAlert,
    unsupportedOption: TriangleAlert,
    untrustedConfig: TriangleAlert,
    ambiguousTarget: TriangleAlert,
    conditionalConfig: TriangleAlert,
    missingUser: TriangleAlert,
    invalidTarget: TriangleAlert,
    invalidPort: TriangleAlert,
    missingIdentity: TriangleAlert,
    multipleIdentities: TriangleAlert,
    unresolvedIdentity: TriangleAlert,
    identityNotAssigned: TriangleAlert,
    identityUnavailable: TriangleAlert,
    identityUnprotected: TriangleAlert,
    identityUnsupported: TriangleAlert,
    missingKnownHosts: ShieldAlert,
    unreachable: CircleX,
    timeout: Clock3,
    hostKey: ShieldAlert,
    authentication: ShieldAlert,
    failed: CircleX,
};

export function TestConnection(target: Target) {
    const { t } = useLocalize();
    const describe = useOutcomeMessage();
    const { result, pending, open, setOpen, test } = useTestConnection(target);
    const inCard = 'path' in target && !!target.path;
    let state: keyof typeof icons = typeof result === 'object' ? 'unsupportedDirective' : (result ?? 'test');

    if (pending) state = 'pending';

    const Icon = icons[state];
    const label = t('draft' in target ? 'connections.testDraft' : 'connections.test');
    let message = result ? describe(result) : label;

    if (pending) message = t('connections.pending');

    if (state === 'multipleIdentities' && 'draft' in target) message = t('connections.multipleIdentitiesDraft');

    return (
        <Tooltip open={open} onOpenChange={setOpen} container={document.body} closeOnPress={false}>
            <TooltipTrigger
                className="connection-test"
                data-result={state}
                aria-busy={pending}
                aria-label={label}
                disabled={pending}
                onClick={test}
                render={<m.button type="button" {...press} />}
            >
                <Icon aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent className="connection-tip" data-result={state} side={inCard ? 'top' : 'bottom'} align="end">
                <span role="status">{message}</span>
            </TooltipContent>
        </Tooltip>
    );
}
