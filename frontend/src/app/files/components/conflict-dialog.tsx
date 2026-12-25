import * as m from 'motion/react-m';
import type { Existing } from '@/app/files/types';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { Callout } from '@/components/ui/callout/callout';
import { FormActions } from '@/components/ui/field/actions';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface Props {
    names: string[];
    answer: (existing: Existing) => void;
    close: () => void;
}

export function ConflictDialog({ names, answer, close }: Props) {
    const { t } = useLocalize();

    return (
        <ActionDialog title={t('files.exists')} close={close} initialFocus=".cancel">
            <div className="form-body">
                <Callout>
                    {t('files.existsHelp')}
                    <ul>
                        {names.map((name) => (
                            <li key={name}>{name}</li>
                        ))}
                    </ul>
                </Callout>
            </div>
            <FormActions>
                <m.button type="button" className="cancel" onClick={close} {...press}>
                    {t('app.cancel')}
                </m.button>
                <m.button type="button" onClick={() => answer('skip')} {...press}>
                    {t('files.skip')}
                </m.button>
                <m.button type="button" onClick={() => answer('keepBoth')} {...press}>
                    {t('files.keepBoth')}
                </m.button>
                <m.button type="button" className="danger" onClick={() => answer('replace')} {...press}>
                    {t('files.replace')}
                </m.button>
            </FormActions>
        </ActionDialog>
    );
}
