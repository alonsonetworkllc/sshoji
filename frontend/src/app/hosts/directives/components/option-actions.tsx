import { ListPlus, CircleMinus } from 'lucide-react';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { Hint } from '@/components/ui/tooltip/hint';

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
            <Hint text={repeatLabel}>
                <m.button type="button" aria-label={repeatLabel} onClick={repeat} {...press}>
                    <ListPlus aria-hidden="true" />
                </m.button>
            </Hint>
            <Hint text={removeLabel}>
                <m.button type="button" aria-label={removeLabel} onClick={remove} {...press}>
                    <CircleMinus aria-hidden="true" />
                </m.button>
            </Hint>
        </div>
    );
}
