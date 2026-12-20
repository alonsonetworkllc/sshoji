import type { HTMLAttributes, PropsWithChildren } from 'react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { useBoundField, useFormContext } from '@/components/ui/field/use-bound-field';
import './style.scss';

interface TextFieldProps {
    label: string;
    description?: string;
    required?: boolean;
    inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
}

export function TextField({ label, description, required, inputMode }: TextFieldProps) {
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

export function Form({ children }: PropsWithChildren) {
    const form = useFormContext();
    return (
        <form
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                void form.handleSubmit();
            }}
        >
            {children}
        </form>
    );
}
