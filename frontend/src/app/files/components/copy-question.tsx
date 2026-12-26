import * as m from 'motion/react-m';
import type { Existing } from '@/app/files/types';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { Callout } from '@/components/ui/callout/callout';
import { FormActions } from '@/components/ui/field/actions';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface Props {
    /** Items whose names are already in use. */
    names: string[];
    /** The copy changes this device's own SSH folder. */
    ssh: boolean;
    answer: (existing: Existing) => void;
    close: () => void;
}

export function CopyQuestion({ names, ssh, answer, close }: Props) {
    const { t } = useLocalize();

    return (
        <ActionDialog title={t(ssh ? 'files.ssh' : 'files.exists')} close={close} initialFocus=".cancel">
            <div className="form-body">
                {ssh && <Callout>{t('files.sshHelp')}</Callout>}
                {!!names.length && (
                    <>
                        <Callout>
                            {ssh && <strong>{t('files.exists')}</strong>} {t('files.existsHelp')}
                        </Callout>
                        <div className="item-list">
                            <ul role="list">
                                {names.map((name) => (
                                    <li key={name}>
                                        <code>{name}</code>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </>
                )}
            </div>
            <FormActions>
                <m.button type="button" className="cancel" onClick={close} {...press}>
                    {t('app.cancel')}
                </m.button>
                {names.length ? (
                    <>
                        <m.button type="button" onClick={() => answer('skip')} {...press}>
                            {t('files.skip')}
                        </m.button>
                        <m.button type="button" onClick={() => answer('keepBoth')} {...press}>
                            {t('files.keepBoth')}
                        </m.button>
                        <m.button type="button" className="danger" onClick={() => answer('replace')} {...press}>
                            {t('files.replace')}
                        </m.button>
                    </>
                ) : (
                    // Never overwrites a file that appeared while the question was open.
                    <m.button type="button" className="primary" onClick={() => answer('keepBoth')} {...press}>
                        {t('files.copy')}
                    </m.button>
                )}
            </FormActions>
        </ActionDialog>
    );
}
