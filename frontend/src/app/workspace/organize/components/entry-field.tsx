import { Field, FieldError } from '@ui-sdk/react/field';
import type { Machine } from '@/app/workspace/types';
import { useBoundField } from '@/components/ui/field/use-bound-field';
import { useLocalize } from '@/core/providers';

export function EntryField({ label, targets }: { label: string; targets?: Machine[] }) {
    const { field, error } = useBoundField();
    const { t } = useLocalize();
    const props = { value: field.state.value, onBlur: field.handleBlur, 'aria-invalid': Boolean(error) };

    return (
        <Field className="field" name={field.name} invalid={Boolean(error)}>
            <label>
                {label}
                {targets ? (
                    <select {...props} onChange={(event) => field.handleChange(event.target.value)}>
                        <option value="">{t('organize.choose')}</option>
                        {targets.map((target) => (
                            <option key={target.id} value={target.id}>
                                {target.alias} · {target.file}
                            </option>
                        ))}
                    </select>
                ) : (
                    <textarea {...props} rows={3} onChange={(event) => field.handleChange(event.target.value)} />
                )}
            </label>
            {error && (
                <FieldError match role="alert">
                    {error}
                </FieldError>
            )}
        </Field>
    );
}
