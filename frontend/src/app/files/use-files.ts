import { useMachine } from '@xstate/react';
import { useEffect } from 'react';
import { transfer } from '@/app/files/machine';
import { outermost } from '@/app/files/rules';
import type { Existing } from '@/app/files/types';
import { usePane, type Pane } from '@/app/files/use-pane';
import type { HostReport } from '@/app/hosts/types';

export function useFiles(report: HostReport | undefined) {
    const left = usePane(report);
    const right = usePane(report);
    const [state, send] = useMachine(transfer);
    const { outcome, progress, job } = state.context;
    const { open } = left;

    useEffect(() => {
        void open({ id: 'local' });
        // Only the first showing opens this device by itself.
        // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Reads the panes as they are now, since either may show another place since the copy began.
    useEffect(() => {
        if (!job || !outcome || outcome.status === 'exists') return;

        const lost = outcome.status === 'failed' && outcome.error === 'closed';

        for (const pane of [left, right]) {
            if (pane.location?.id === job.to) pane.reload(job.folder);

            // A lost connection can be on either side. Reading both shows which one to reconnect.
            if (lost && pane.location?.id === job.from) pane.reload();
        }
        // Only a new outcome refreshes the panes.
        // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, [outcome]);

    function copy(from: Pane, to: Pane, paths: string[], folder = to.root) {
        if (!from.location || !to.location || !paths.length || !state.matches('idle')) return;

        send({
            type: 'copy',
            job: {
                from: from.location.id,
                paths: outermost(paths),
                to: to.location.id,
                folder,
            },
        });
    }

    return {
        left,
        right,
        copy,
        copying: state.matches('copying'),
        stopping: state.matches({ copying: 'stopping' }),
        conflicts: state.matches('asking') && outcome?.status === 'exists' ? outcome.names : undefined,
        folder: job?.folder,
        outcome,
        progress,
        answer: (existing: Existing) => send({ type: 'answer', existing }),
        cancel: () => send({ type: 'cancel' }),
        dismiss: () => send({ type: 'dismiss' }),
    };
}
