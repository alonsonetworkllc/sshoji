import { useState } from 'react';
import { Info } from 'lucide-react';
import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { FormActions } from '@/components/ui/field/actions';
import { useLocalize } from '@/core/providers';
import './about.scss';

const topics: ('files' | 'organization' | 'privacy')[] = ['files', 'organization', 'privacy'];

export function About({ version }: { version?: string }) {
    const { t } = useLocalize();
    const [open, setOpen] = useState(false);
    const copyright = `© ${new Date().getFullYear()} Alonso Network`;

    return (
        <>
            <button
                type="button"
                className="about-button"
                aria-haspopup="dialog"
                aria-label={`${copyright}. ${t('app.about.open')}`}
                onClick={() => setOpen(true)}
            >
                <Info aria-hidden="true" />
                <span>{copyright}</span>
            </button>
            {open && (
                <Dialog open container={document.body} onOpenChange={setOpen}>
                    <DialogBackdrop className="group-shade" />
                    <DialogContent
                        className="group-editor action-dialog about"
                        inline={!('showPopover' in HTMLElement.prototype)}
                        initialFocus=".close"
                    >
                        <DialogTitle>{t('app.about.open')}</DialogTitle>
                        <div className="form-body">
                            <p>{t('app.about.purpose')}</p>
                            {topics.map((topic) => (
                                <section key={topic}>
                                    <h3>{t(`app.about.${topic}`)}</h3>
                                    <p>{t(`app.about.${topic}Help`)}</p>
                                </section>
                            ))}
                            <small>
                                {version && `${t('app.about.version', { version })} · `}
                                {copyright}
                            </small>
                        </div>
                        <FormActions>
                            <button type="button" className="close" onClick={() => setOpen(false)}>
                                {t('app.about.close')}
                            </button>
                        </FormActions>
                    </DialogContent>
                </Dialog>
            )}
        </>
    );
}
