import { useId } from 'react';
import { SegmentOptions, type SegmentOption } from './segment-options';
import { useBoundField } from './use-bound-field';

interface Props {
    label: string;
    options: readonly SegmentOption[];
    onChange?: (value: string) => void;
}

export function SegmentedField({ label, options, onChange }: Props) {
    const { field, error } = useBoundField();
    const id = useId();

    return (
        <fieldset className="field segmented" aria-describedby={error ? id : undefined} aria-invalid={!!error}>
            <legend>{label}</legend>
            <SegmentOptions
                options={options}
                value={field.state.value}
                onChange={onChange ?? field.handleChange}
                onLeave={field.handleBlur}
            />{' '}
            {error && (
                <small id={id} role="alert" data-slot="field-error">
                    {error}
                </small>
            )}
        </fieldset>
    );
}
