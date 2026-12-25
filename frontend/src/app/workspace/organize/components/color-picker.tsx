import { useId, useState } from 'react';
import type { en } from '@/app/workspace/organize/locales/en';
import { SegmentOptions } from '@/components/ui/field/segment-options';
import { RadioTile } from '@/components/ui/field/tile';
import { useLocalize } from '@/core/providers';
import './color-picker.scss';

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

    const swatches: { hue: keyof typeof en.colors; color: string }[] = [
        { hue: 'default', color: '' },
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
                    <RadioTile
                        key={hue}
                        className={`swatch ${color || 'default'}`}
                        name={id}
                        label={t(`organize.colors.${hue}`)}
                        checked={value === color}
                        onChange={() => onChange(color)}
                    />
                ))}
            </fieldset>
        </div>
    );
}
