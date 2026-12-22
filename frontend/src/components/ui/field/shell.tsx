import type { ReactNode } from 'react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@ui-sdk/react/field';
import './style.scss';

interface Props {
    name: string;
    label: string;
    description?: string;
    error: string | null;
    className?: string;
    children: ReactNode;
}

export function FieldShell({ name, label, description, error, className, children }: Props) {
    return (
        <Field className={className ? `field ${className}` : 'field'} name={name} invalid={Boolean(error)}>
            <FieldLabel>{label}</FieldLabel>
            {children}
            {description && <FieldDescription>{description}</FieldDescription>}
            {error && (
                <FieldError match role="alert">
                    {error}
                </FieldError>
            )}
        </Field>
    );
}
