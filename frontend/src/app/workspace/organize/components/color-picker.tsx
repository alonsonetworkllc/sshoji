import { useId, useState } from 'react';
import type { en } from '@/app/workspace/organize/locales/en';
import { SegmentOptions } from '@/components/ui/field/segment-options';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';

type Tone = keyof typeof en.tones;

const tones: Tone[] = ['pastel', 'bright', 'dark'];

const hues: Exclude<keyof typeof en.colors, 'default'>[] = [
    'blue',
    'green',
    'orange',
    'red',
    'purple',
    'pink',
    'yellow',
];

interface Props {
    value: string;
    onChange: (color: string) => void;
    disabled?: boolean;
}

export function ColorPicker({ value, onChange, disabled }: Props) {
    const id = useId();
    const { t } = useLocalize();
    const [tone, setTone] = useState<Tone>(() => tones.find((name) => value.startsWith(`${name}-`)) ?? 'pastel');

    const swatches = [
        { hue: 'default' as const, color: '' },
        // Pastel names carry no prefix because saved colors predate the other tones.
        ...hues.map((hue) => ({ hue, color: tone === 'pastel' ? hue : `${tone}-${hue}` })),
    ];

    return (
        <div className="colors">
            <SegmentOptions
                compact
                label={t('organize.tone')}
                options={tones.map((name) => ({ value: name, label: t(`organize.tones.${name}`), disabled }))}
                value={tone}
                onChange={setTone}
            />
            <fieldset disabled={disabled} aria-label={`${t('organize.color')}, ${t(`organize.tones.${tone}`)}`}>
                <legend>{t('organize.color')}</legend>
                {swatches.map(({ hue, color }) => (
                    <Hint key={hue} text={t(`organize.colors.${hue}`)}>
                        <label className={`swatch ${color || 'default'}`}>
                            <input
                                type="radio"
                                name={id}
                                value={color}
                                checked={value === color}
                                onChange={() => onChange(color)}
                            />
                            <span>{t(`organize.colors.${hue}`)}</span>
                        </label>
                    </Hint>
                ))}
            </fieldset>
        </div>
    );
}
