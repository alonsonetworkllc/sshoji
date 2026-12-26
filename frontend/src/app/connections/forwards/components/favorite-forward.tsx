import { Star } from 'lucide-react';
import type { Forward, WorkspaceAction } from '@/app/workspace/types';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';

interface Props {
    forward: Forward;
    disabled?: boolean;
    save: (action: WorkspaceAction) => void;
}

export function FavoriteForward({ forward: { listenPort, favorite }, disabled, save }: Props) {
    const { t } = useLocalize();

    return (
        <IconButton
            className="accent"
            label={t(favorite ? 'forwards.unfavorite' : 'forwards.favorite', { port: listenPort })}
            hint={t(favorite ? 'organize.unfavorite' : 'organize.favorite')}
            disabled={disabled}
            onClick={() => save({ type: 'set_forward_favorite', listenPort, favorite: !favorite })}
        >
            <Star aria-hidden="true" fill={favorite ? 'currentColor' : 'none'} />
        </IconButton>
    );
}
