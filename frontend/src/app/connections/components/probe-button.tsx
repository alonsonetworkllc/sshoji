import { CircleCheck, CircleX, Clock3, Hourglass, ShieldAlert, TriangleAlert, type LucideIcon } from 'lucide-react';
import * as m from 'motion/react-m';
import type { Probe } from '@/app/connections/use-probe';
import { StatusHint } from '@/components/ui/tooltip/status-hint';
import { press } from '@/core/motion';
import '../style.scss';

const icons = {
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
    proxied: TriangleAlert,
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

interface Props {
    probe: Probe;
    state: keyof typeof icons | 'test';
    idle: LucideIcon;
    label: string;
    message: string;
    side?: 'top' | 'bottom';
}

export function ProbeButton({ probe, state, idle, label, message, side }: Props) {
    const { pending, open, setOpen, run } = probe;
    let Icon = state === 'test' ? idle : icons[state];

    if (pending) Icon = Hourglass;

    return (
        <StatusHint text={message} open={open} onOpenChange={setOpen} side={side}>
            <m.button
                type="button"
                className="connection-test"
                data-result={pending ? 'pending' : state}
                aria-busy={pending}
                aria-label={label}
                disabled={pending}
                onClick={run}
                {...press}
            >
                <Icon aria-hidden="true" />
            </m.button>
        </StatusHint>
    );
}
