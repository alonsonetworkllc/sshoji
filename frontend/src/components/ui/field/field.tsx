import type { HTMLAttributes } from 'react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { useBoundField } from '@/components/ui/field/use-bound-field';
import './style.scss';

interface TextFieldProps {
    label: string;
    description?: string;
    required?: boolean;
    inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
    type?: 'text' | 'number' | 'password';
    placeholder?: string;
}

export function TextField({ label, description, required, inputMode, type, placeholder }: TextFieldProps) {
    const { field, error } = useBoundField();

    return (
        <Field className="field" name={field.name} invalid={Boolean(error)}>
            <FieldLabel>{label}</FieldLabel>
            <Input
                value={field.state.value}
                onValueChange={(value) => field.handleChange(value)}
                onBlur={field.handleBlur}
                aria-required={required}
                inputMode={inputMode}
                type={type}
                placeholder={placeholder}
                autoComplete="off"
                spellCheck={false}
            />
            {description && <FieldDescription>{description}</FieldDescription>}
            {error && (
                <FieldError match role="alert">
                    {error}
                </FieldError>
            )}
        </Field>
    );
}
