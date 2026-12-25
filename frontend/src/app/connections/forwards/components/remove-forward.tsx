import { CircleMinus } from 'lucide-react';
import type { Controls } from '@/app/workspace/organize/use-organize';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';

interface Props {
    id: string;
    listenPort: number;
    save: Controls['save'];
}

export function RemoveForward({ id, listenPort, save }: Props) {
    const { t } = useLocalize();

    return (
        <IconButton
            className="danger"
            label={t('forwards.remove', { port: listenPort })}
            hint={t('forwards.removeHint')}
            onClick={() => save({ type: 'delete_forward', id, listenPort })}
        >
            <CircleMinus aria-hidden="true" />
        </IconButton>
    );
}
