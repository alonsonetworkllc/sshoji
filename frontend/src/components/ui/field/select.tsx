import type { ReactNode } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { FieldControl } from '@ui-sdk/react/field';
import { FieldShell } from './shell';
import { useBoundField } from './use-bound-field';

interface Props {
    label: string;
    children: ReactNode;
}

export function SelectField({ label, children }: Props) {
    const { field, error } = useBoundField();

    return (
        <FieldShell name={field.name} label={label} error={error}>
            <div className="select-control">
                <FieldControl
                    render={
                        <select
                            value={field.state.value}
                            onChange={(event) => field.handleChange(event.target.value)}
                            onBlur={field.handleBlur}
                        >
                            {children}
                        </select>
                    }
                />
                <ChevronsUpDown aria-hidden="true" />
            </div>
        </FieldShell>
    );
}
