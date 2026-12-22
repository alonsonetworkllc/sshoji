import { useId } from 'react';
import type { en } from '@/app/workspace/organize/locales/en';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';

const colors: (keyof typeof en.colors)[] = ['default', 'blue', 'green', 'orange', 'red', 'purple', 'pink', 'yellow'];

interface Props {
    value: string;
    onChange: (color: string) => void;
    disabled?: boolean;
}

export function ColorPicker({ value, onChange, disabled }: Props) {
    const id = useId();
    const { t } = useLocalize();

    return (
        <fieldset disabled={disabled}>
            <legend>{t('organize.color')}</legend>
            {colors.map((color) => (
                <Hint key={color} text={t(`organize.colors.${color}`)}>
                    <label className={`swatch ${color}`}>
                        <input
                            type="radio"
                            name={id}
                            value={color}
                            checked={(value || 'default') === color}
                            onChange={() => onChange(color === 'default' ? '' : color)}
                        />
                        <span>{t(`organize.colors.${color}`)}</span>
                    </label>
                </Hint>
            ))}
        </fieldset>
    );
}
