import { useState } from 'react';
import { Info } from 'lucide-react';
import * as m from 'motion/react-m';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { FormActions } from '@/components/ui/field/actions';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import darkIcon from '../../../../../../assets/brand/icon-dark.svg';
import lightIcon from '../../../../../../assets/brand/icon-light.svg';
import './about.scss';

const topics: ('files' | 'organization' | 'privacy')[] = ['files', 'organization', 'privacy'];

export function About({ version }: { version?: string }) {
    const { t } = useLocalize();
    const [open, setOpen] = useState(false);

    return (
        <>
            <button type="button" className="about-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
                <Info aria-hidden="true" />
                <span>sshoji{version && ` v${version}`}</span>
            </button>
            {open && (
                <ActionDialog
                    className="about"
                    title={t('app.about.open')}
                    close={() => setOpen(false)}
                    initialFocus=".close"
                >
                    <div className="form-body">
                        <picture>
                            <source media="(prefers-color-scheme: dark)" srcSet={darkIcon} />
                            <img src={lightIcon} alt="" draggable={false} />
                        </picture>
                        <p>{t('app.about.purpose')}</p>
                        {topics.map((topic) => (
                            <section key={topic}>
                                <h3>{t(`app.about.${topic}`)}</h3>
                                <p>{t(`app.about.${topic}Help`)}</p>
                            </section>
                        ))}
                        <small>
                            {version && `${t('app.about.version', { version })} · `}© {new Date().getFullYear()} Alonso
                            Network LLC
                        </small>
                    </div>
                    <FormActions>
                        <m.button type="button" className="close" onClick={() => setOpen(false)} {...press}>
                            {t('app.about.close')}
                        </m.button>
                    </FormActions>
                </ActionDialog>
            )}
        </>
    );
}
