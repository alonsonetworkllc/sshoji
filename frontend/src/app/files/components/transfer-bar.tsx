import { Progress, ProgressIndicator, ProgressLabel, ProgressTrack } from '@ui-sdk/react/progress';
import { X } from 'lucide-react';
import { formatSize } from '@/app/files/rules';
import type { useFiles } from '@/app/files/use-files';
import { IconButton } from '@/components/ui/button/icon-button';
import { baseName } from '@/core/path';
import { useLocalize } from '@/core/providers';

interface Props {
    transfer: ReturnType<typeof useFiles>;
}

export function TransferBar({ transfer: { job, working, stopping, progress, outcome, cancel, dismiss } }: Props) {
    const { t, locale } = useLocalize();
    const deleting = job?.kind === 'delete';

    if (working) {
        const { done = 0, total = 0, name = '' } = progress ?? {};
        const amount = (value: number) => (deleting ? value.toLocaleString(locale) : formatSize(value, locale));
        const values = { done: amount(done), total: amount(total) };

        return (
            <div className="transfer">
                <Progress value={total ? (done / total) * 100 : null}>
                    <ProgressLabel>
                        {name
                            ? t(deleting ? 'files.deleting' : 'files.copying', { name: baseName(name) })
                            : t(deleting ? 'files.preparingDelete' : 'files.preparing')}
                    </ProgressLabel>
                    <ProgressTrack>
                        <ProgressIndicator />
                    </ProgressTrack>
                    <small>{total > 0 && t('files.of', values)}</small>
                </Progress>
                <IconButton
                    label={t(deleting ? 'files.cancelDelete' : 'files.cancel')}
                    disabled={stopping}
                    onClick={cancel}
                >
                    <X aria-hidden="true" />
                </IconButton>
            </div>
        );
    }

    if (!outcome || outcome.status === 'ask' || outcome.status === 'confirm') return null;

    const error = 'error' in outcome ? outcome.error : null;
    const parts: string[] = [];

    if (outcome.status === 'cancelled') parts.push(t('files.cancelled'));

    if (outcome.status === 'done') {
        parts.push(t('files.copied', { copied: outcome.copied }));

        if (outcome.skipped) parts.push(t('files.skipped', { skipped: outcome.skipped }));
    }

    if (outcome.status === 'deleted') {
        const here = deleting && !job.alias;

        parts.push(t(here ? 'files.trashed' : 'files.deleted', { count: outcome.removed.toLocaleString(locale) }));

        if (outcome.cancelled) parts.push(t('files.stopped'));
    }

    if (error) parts.push(t(`files.errors.${error}`));

    if (outcome.status === 'deleted' && outcome.left.length)
        parts.push(t('files.left', { names: new Intl.ListFormat(locale).format(outcome.left) }));

    return (
        <div className="transfer">
            <span role={error ? 'alert' : 'status'}>{parts.join('  ·  ')}</span>
            <IconButton label={t('files.dismiss')} onClick={dismiss}>
                <X aria-hidden="true" />
            </IconButton>
        </div>
    );
}
