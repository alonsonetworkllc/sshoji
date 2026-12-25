import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';

interface Props {
    /** Unset when there is nowhere to go. */
    back?: () => void;
    forward?: () => void;
    disabled: boolean;
}

export function PlaceButtons({ back, forward, disabled }: Props) {
    const { t } = useLocalize();

    return (
        <div className="actions places" role="group" aria-label={t('app.places')}>
            <IconButton
                label={t('app.back')}
                hint={t('app.backHint')}
                shortcut="back"
                onClick={back}
                disabled={disabled || !back}
            >
                <ChevronLeft aria-hidden="true" />
            </IconButton>
            <IconButton
                label={t('app.forward')}
                hint={t('app.forwardHint')}
                shortcut="forward"
                onClick={forward}
                disabled={disabled || !forward}
            >
                <ChevronRight aria-hidden="true" />
            </IconButton>
        </div>
    );
}
