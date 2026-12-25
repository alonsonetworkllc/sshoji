import type { ComponentProps } from 'react';
import { CopyButton } from '@/components/ui/copy/copy-button';
import { TextField } from '@/components/ui/field/field';
import { useBoundField } from '@/components/ui/field/use-bound-field';
import { useLocalize } from '@/core/providers';

/** A connection setting with its copy button. Render it inside a form.AppField. */
export function ConnectionField(props: Omit<ComponentProps<typeof TextField>, 'placeholder'>) {
    const { t } = useLocalize();
    const { value } = useBoundField().field.state;

    return (
        <div className="directive">
            <TextField {...props} placeholder={t('hosts.undeclared')} />
            {value && <CopyButton value={value} name={props.label} />}
        </div>
    );
}
