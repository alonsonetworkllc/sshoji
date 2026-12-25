import type { MappedKey } from '@/app/workspace/overview/use-workspace';
import { useLocalize } from '@/core/providers';

interface Props {
    mapping: MappedKey;
    showAlias?: boolean;
}

export function MappingStatus({ mapping: { key, link }, showAlias }: Props) {
    const { t } = useLocalize();

    return (
        <small>
            {showAlias && `${link.alias} · `}
            {t(`keys.${link.origin}`)} · {t(`keys.${key.status}`)}
        </small>
    );
}
