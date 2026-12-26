import { formatDate } from '@/shared/format-date';
import { formatSize, modeOf } from '@/app/files/rules';
import type { FileEntry } from '@/app/files/types';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';

interface Props {
    selected: FileEntry[];
}

export function SelectionDetail({ selected }: Props) {
    const { t, locale } = useLocalize();
    const [entry, ...others] = selected;

    if (!entry) return <small />;

    if (others.length)
        return (
            <small role="status">
                {t('app.selected')}: {selected.length}
            </small>
        );

    const facts = [
        modeOf(entry),
        entry.folder ? '' : formatSize(entry.size, locale),
        formatDate(entry.modified, locale),
        entry.target ? `→ ${entry.target}` : '',
    ];

    const detail = facts.filter(Boolean).join(' · ');

    return (
        <Hint text={t('files.detail', { detail })}>
            <small>{detail}</small>
        </Hint>
    );
}
