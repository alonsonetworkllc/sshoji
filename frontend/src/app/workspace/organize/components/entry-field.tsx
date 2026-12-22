import { TextAreaField } from '@/components/ui/field/textarea';
import { SelectField } from '@/components/ui/field/select';
import type { Machine } from '@/app/workspace/types';
import { useLocalize } from '@/core/providers';

export function EntryField({ label, targets }: { label: string; targets?: Machine[] }) {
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

    return <TextAreaField label={label} />;
}
