import { Field, FieldError } from '@ui-sdk/react/field';
import { SelectField } from '@/components/ui/field/select';
import type { Machine } from '@/app/workspace/types';
import { useBoundField } from '@/components/ui/field/use-bound-field';
import { useLocalize } from '@/core/providers';

export function EntryField({ label, targets }: { label: string; targets?: Machine[] }) {
    const { field, error } = useBoundField();
    const { t } = useLocalize();

    if (targets) {
        return (
            <SelectField label={label}>
                <option value="">{t('organize.choose')}</option>
                {targets.map((target) => (
                    <option key={target.id} value={target.id}>
                        {target.alias} · {target.file}
                    </option>
                ))}
            </SelectField>
        );
    }

    return (
        <Field className="field" name={field.name} invalid={Boolean(error)}>
            <textarea
                value={field.state.value}
                onBlur={field.handleBlur}
                aria-invalid={Boolean(error)}
                aria-label={label}
                placeholder={label}
                rows={1}
                onChange={(event) => field.handleChange(event.target.value)}
            />
            {error && (
                <FieldError match role="alert">
                    {error}
                </FieldError>
            )}
        </Field>
    );
}
