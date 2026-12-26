import { childPath } from '@/app/files/rules';
import type { DeleteJob } from '@/app/files/types';
import { usePlaceName } from '@/app/files/use-place-name';
import { ConfirmDialog } from '@/components/templates/action-dialog/confirm-dialog';
import { Callout } from '@/components/ui/callout/callout';
import { useLocalize } from '@/core/providers';

interface Props {
    job: DeleteJob;
    /** The items are part of this device's own SSH folder. */
    ssh: boolean;
    confirm: () => void;
    close: () => void;
}

export function DeleteQuestion({ job, ssh, confirm, close }: Props) {
    const { t } = useLocalize();
    const nameOf = usePlaceName();
    const place = nameOf(job);

    return (
        <ConfirmDialog
            title={t(job.alias ? 'files.deleteTitle' : 'files.trashTitle')}
            confirm={t(job.alias ? 'files.delete' : 'files.trash')}
            onConfirm={confirm}
            close={close}
        >
            {ssh && <Callout>{t('files.sshChange')}</Callout>}
            <Callout>
                {t(job.alias ? 'files.deleteHelp' : 'files.trashHelp', { place })}
                <ul>
                    {job.items
                        .map(({ folder, name }) => childPath(folder, name))
                        .map((path) => (
                            <li key={path}>
                                <code dir="ltr">{path}</code>
                            </li>
                        ))}
                </ul>
            </Callout>
        </ConfirmDialog>
    );
}
