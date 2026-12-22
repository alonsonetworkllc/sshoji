import { FieldControl } from '@ui-sdk/react/field';
import { FieldShell } from './shell';
import { useBoundField } from './use-bound-field';

export function TextAreaField({ label }: { label: string }) {
    const { field, error } = useBoundField();

    return (
        <FieldShell name={field.name} error={error} label={label} className="multiline">
            <FieldControl
                render={
                    <textarea
                        rows={1}
                        placeholder={label}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) => field.handleChange(event.target.value)}
                    />
                }
            />
        </FieldShell>
    );
}
