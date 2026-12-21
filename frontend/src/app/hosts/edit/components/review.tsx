import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { TriangleAlert } from 'lucide-react';
import { useIsPresent } from 'motion/react';
import * as m from 'motion/react-m';
import { Changes } from '@/app/hosts/edit/components/changes';
import type { HostPreview } from '@/app/hosts/types';
import type { useEditHost } from '../use-edit-host';
import { fadeIn, press, riseIn } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './review.scss';

interface Props {
    editor: ReturnType<typeof useEditHost>;
    preview: HostPreview;
}

export function Review({ editor, preview }: Props) {
    const { t } = useLocalize();
    const present = useIsPresent();
    const { saving, back, save, reviewTrigger } = editor;

    function dismiss(open: boolean) {
        if (!open && present && !saving) back();
    }

    return (
        <Dialog
            open={present}
            container={document.body}
            onOpenChange={dismiss}
            dismissible={!saving}
            closeOnOutsidePress={false}
        >
            <DialogBackdrop className="review-shade" render={<m.div {...fadeIn} exit={fadeIn.initial} />} />
            <DialogContent
                inline={!('showPopover' in HTMLElement.prototype)}
                initialFocus=".back"
                finalFocus={() => editor.reloadTrigger.current ?? reviewTrigger.current}
                inert={!present}
                aria-hidden={!present}
                aria-busy={saving}
                className="review"
                render={<m.div {...riseIn} exit={riseIn.initial} />}
            >
                <header>
                    <DialogTitle>{t('editor.review')}</DialogTitle>
                </header>
                <div className="content">
                    {editor.impact && (
                        <aside>
                            <TriangleAlert aria-hidden="true" />
                            {t(editor.impact)}
                        </aside>
                    )}
                    <Changes preview={preview} />
                </div>
                <footer>
                    <m.button type="button" className="back" disabled={saving} onClick={back} {...press}>
                        {t('editor.back')}
                    </m.button>
                    <m.button
                        type="button"
                        className="primary"
                        disabled={saving}
                        onClick={() => save(preview.id)}
                        {...press}
                    >
                        {t(saving ? 'editor.saving' : 'editor.save')}
                    </m.button>
                </footer>
            </DialogContent>
        </Dialog>
    );
}
