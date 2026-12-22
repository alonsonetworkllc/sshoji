import type { HTMLAttributes } from 'react';
import { FieldShell } from './shell';
import { Input } from '@ui-sdk/react/input';
import { useBoundField } from '@/components/ui/field/use-bound-field';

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
        <FieldShell name={field.name} label={label} description={description} error={error}>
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
        </FieldShell>
    );
}
