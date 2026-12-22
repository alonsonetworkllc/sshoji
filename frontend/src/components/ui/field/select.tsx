import type { ReactNode } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { Field, FieldControl, FieldError, FieldLabel } from '@ui-sdk/react/field';
import { useBoundField } from './use-bound-field';
import './style.scss';

interface Props {
    label: string;
    children: ReactNode;
    onChange?: (value: string) => void;
}

export function SelectField({ label, children, onChange }: Props) {
    const { field, error } = useBoundField();

    return (
        <Field className="field" name={field.name} invalid={Boolean(error)}>
            <FieldLabel>{label}</FieldLabel>
            <div className="select-control">
                <FieldControl
                    render={
                        <select
                            value={field.state.value}
                            onChange={(event) => (onChange ?? field.handleChange)(event.target.value)}
                            onBlur={field.handleBlur}
                        >
                            {children}
                        </select>
                    }
                />
                <ChevronsUpDown aria-hidden="true" />
            </div>
            {error && (
                <FieldError match role="alert">
                    {error}
                </FieldError>
            )}
        </Field>
    );
}
