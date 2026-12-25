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

export function TransferBar({ transfer: { copying, stopping, progress, outcome, cancel, dismiss } }: Props) {
    const { t, locale } = useLocalize();

    if (copying) {
        const { done = 0, total = 0, name = '' } = progress ?? {};
        const values = { done: formatSize(done, locale), total: formatSize(total, locale) };

        return (
            <div className="transfer">
                <Progress value={total ? (done / total) * 100 : null}>
                    <ProgressLabel>
                        {name ? t('files.copying', { name: baseName(name) }) : t('files.preparing')}
                    </ProgressLabel>
                    <ProgressTrack>
                        <ProgressIndicator />
                    </ProgressTrack>
                    <small>{total > 0 && t('files.of', values)}</small>
                </Progress>
                <IconButton label={t('files.cancel')} disabled={stopping} onClick={cancel}>
                    <X aria-hidden="true" />
                </IconButton>
            </div>
        );
    }

    if (!outcome || outcome.status === 'exists') return null;

    const failed = outcome.status === 'failed';
    let message = '';

    if (failed) message = t(`files.errors.${outcome.error}`);

    if (outcome.status === 'cancelled') message = t('files.cancelled');

    if (outcome.status === 'done') {
        message = t('files.copied', { copied: outcome.copied });

        if (outcome.skipped) message += `  ·  ${t('files.skipped', { skipped: outcome.skipped })}`;
    }

    return (
        <div className="transfer">
            <span role={failed ? 'alert' : 'status'}>{message}</span>
            <IconButton label={t('files.dismiss')} onClick={dismiss}>
                <X aria-hidden="true" />
            </IconButton>
        </div>
    );
}
