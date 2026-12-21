import { ListPlus, Trash2 } from 'lucide-react';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface Props {
    label: string;
    repeat: () => void;
    remove: () => void;
}

export function OptionActions({ label, repeat, remove }: Props) {
    const { t } = useLocalize();
    const repeatLabel = t('directives.repeat', { name: label });
    const removeLabel = t('directives.remove', { name: label });

    return (
        <div className="actions">
            <m.button type="button" aria-label={repeatLabel} title={repeatLabel} onClick={repeat} {...press}>
                <ListPlus aria-hidden="true" />
            </m.button>
            <m.button type="button" aria-label={removeLabel} title={removeLabel} onClick={remove} {...press}>
                <Trash2 aria-hidden="true" />
            </m.button>
        </div>
    );
}
