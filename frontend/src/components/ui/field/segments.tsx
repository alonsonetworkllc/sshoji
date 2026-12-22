import { LayoutGroup } from 'motion/react';
import * as m from 'motion/react-m';
import { useId } from 'react';
import { useBoundField } from './use-bound-field';
import './style.scss';

interface Props {
    label: string;
    options: readonly { value: string; label: string; disabled?: boolean }[];
    onChange?: (value: string) => void;
}

export function SegmentedField({ label, options, onChange }: Props) {
    const { field, error } = useBoundField();
    const id = useId();

    return (
        <fieldset className="field segmented" aria-describedby={error ? id : undefined} aria-invalid={!!error}>
            <legend>{label}</legend>
            <LayoutGroup id={id}>
                <div
                    className="segments"
                    onBlur={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) field.handleBlur();
                    }}
                >
                    {options.map((option) => (
                        <label key={option.value}>
                            <input
                                type="radio"
                                name={id}
                                value={option.value}
                                checked={field.state.value === option.value}
                                disabled={option.disabled}
                                onChange={() => (onChange ?? field.handleChange)(option.value)}
                            />
                            {field.state.value === option.value && (
                                <m.span aria-hidden="true" className="indicator" layoutId="selection" />
                            )}
                            <span className="caption">{option.label}</span>
                        </label>
                    ))}
                </div>
            </LayoutGroup>{' '}
            {error && (
                <small id={id} role="alert">
                    {error}
                </small>
            )}
        </fieldset>
    );
}
