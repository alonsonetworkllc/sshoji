import type { Place } from '@/app/files/use-pane';
import { useLocalize } from '@/core/providers';

export function usePlaceName() {
    const { t } = useLocalize();

    return ({ alias }: Pick<Place, 'alias'>) => alias ?? t('files.thisDevice');
}
