import type { Place } from '@/app/files/use-pane';
import { useLocalize } from '@/core/providers';

export function usePlaceName() {
    const { t } = useLocalize();

    return ({ alias }: Place) => alias ?? t('files.thisDevice');
}
