import { Field, FieldControl, FieldError, FieldLabel } from '@ui-sdk/react/field';
import { useBoundField } from './use-bound-field';
import './style.scss';

interface Props {
    label: string;
    inverted?: boolean;
    onChange?: (value: boolean) => void;
}

export function CheckboxField({ label, inverted = false, onChange }: Props) {
    const { field, error } = useBoundField<boolean>();

    return (
        <Field className="field checkbox" name={field.name} invalid={Boolean(error)}>
            <FieldLabel>
                <FieldControl
                    type="checkbox"
                    checked={inverted ? !field.state.value : field.state.value}
                    onChange={(event) =>
                        (onChange ?? field.handleChange)(inverted ? !event.target.checked : event.target.checked)
                    }
                    onBlur={field.handleBlur}
                />
                {label}
            </FieldLabel>
            {error && (
                <FieldError match role="alert">
                    {error}
                </FieldError>
            )}
        </Field>
    );
}
