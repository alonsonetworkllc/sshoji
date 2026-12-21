import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { useNameForm } from '../use-result';

interface NameFormProps {
    resolve: (name: string) => Promise<void>;
    pending: boolean;
}

export function NameForm({ resolve, pending }: NameFormProps) {
    const { t } = useLocalize();
    const form = useNameForm(resolve);

    return (
        <form.AppForm>
            <form.Form>
                <form.AppField name="name">
                    {(field) => <field.TextField label={t('keys.newName')} required />}
                </form.AppField>
                <m.button type="submit" disabled={pending} {...press}>
                    {t('keys.copy')}
                </m.button>
            </form.Form>
        </form.AppForm>
    );
}
