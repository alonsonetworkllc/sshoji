import { useMachine } from '@xstate/react';
import { useEffect } from 'react';
import { transfer } from '@/app/files/machine';
import { outermost, parentPath } from '@/app/files/rules';
import type { Existing } from '@/app/files/types';
import { usePane, type Pane } from '@/app/files/use-pane';
import type { HostReport } from '@/app/hosts/types';

export function useFiles(report: HostReport | undefined, refreshKeys: () => void) {
    const left = usePane(report, refreshKeys);
    const right = usePane(report, refreshKeys);
    const [state, send] = useMachine(transfer);
    const { outcome, progress, job } = state.context;
    const { open } = left;

    useEffect(() => {
        void open({ id: 'local' });
        // Only the first showing opens this device by itself.
        // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Reads the panes as they are now, since either may show another place since the job began.
    useEffect(() => {
        if (!job || !outcome || outcome.status === 'ask' || outcome.status === 'confirm') return;

        refreshKeys();

        const lost = outcome.status === 'failed' && outcome.error === 'closed';

        for (const pane of [left, right]) {
            const id = pane.location?.id;

            if (job.kind === 'delete') {
                if (id === job.location) pane.reload();

                continue;
            }

            if (id === job.to) pane.reload(job.folder);

            // A lost connection can be on either side. Reading both shows which one to reconnect.
            if (lost && id === job.from) pane.reload();
        }
        // Only a new outcome refreshes the panes.
        // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, [outcome]);

    function copy(from: Pane, to: Pane, paths: string[], folder = to.root) {
        if (!from.location || !to.location || !paths.length || !state.matches('idle')) return;

        send({
            type: 'start',
            job: {
                kind: 'copy',
                from: from.location.id,
                paths: outermost(paths),
                to: to.location.id,
                folder,
                existing: 'ask',
            },
        });
    }

    function remove({ place, location, selected }: Pane) {
        if (!location || !selected.length || !state.matches('idle')) return;

        const paths = outermost(selected.map(({ path }) => path));

        send({
            type: 'start',
            job: {
                kind: 'delete',
                location: location.id,
                alias: place?.alias,
                items: selected
                    .filter(({ path }) => paths.includes(path))
                    .map(({ path, entry }) => ({ folder: parentPath(path), name: entry.name })),
                confirmed: false,
            },
        });
    }

    const asking = state.matches('asking');

    return {
        left,
        right,
        copy,
        remove,
        job,
        working: state.matches('working'),
        stopping: state.matches({ working: 'stopping' }),
        question: asking && outcome?.status === 'ask' ? outcome : undefined,
        deletion: asking && outcome?.status === 'confirm' && job?.kind === 'delete' ? { ...outcome, job } : undefined,
        outcome,
        progress,
        answer: (existing: Existing) => job?.kind === 'copy' && send({ type: 'start', job: { ...job, existing } }),
        confirm: () => job?.kind === 'delete' && send({ type: 'start', job: { ...job, confirmed: true } }),
        cancel: () => send({ type: 'cancel' }),
        dismiss: () => send({ type: 'dismiss' }),
    };
}
