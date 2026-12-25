import { CircleMinus, ListPlus } from 'lucide-react';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';

interface Props {
    label: string;
    repeat: () => void;
    remove: () => void;
}

export function OptionActions({ label, repeat, remove }: Props) {
    const { t } = useLocalize();

    return (
        <div className="icon-actions">
            <IconButton label={t('directives.repeat', { name: label })} onClick={repeat}>
                <ListPlus aria-hidden="true" />
            </IconButton>
            <IconButton className="danger" label={t('directives.remove', { name: label })} onClick={remove}>
                <CircleMinus aria-hidden="true" />
            </IconButton>
        </div>
    );
}
