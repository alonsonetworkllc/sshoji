import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { TriangleAlert } from 'lucide-react';
import { useIsPresent } from 'motion/react';
import * as m from 'motion/react-m';
import { Changes } from '@/app/hosts/edit/components/changes';
import type { HostPreview } from '@/app/hosts/types';
import type { useEditHost } from '../use-edit-host';
import { FormActions } from '@/components/ui/field/actions';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { fadeIn, press, riseIn } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './review.scss';

interface Props {
    editor: ReturnType<typeof useEditHost>;
    preview: HostPreview | null;
    deleting?: boolean;
}

export function Review({ editor, preview, deleting = false }: Props) {
    const { t } = useLocalize();
    const present = useIsPresent();
    const { saving, save, reviewTrigger, error } = editor;
    const back = preview ? editor.back : editor.cancel;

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
                aria-busy={saving || editor.previewing}
                className="review"
                render={<m.div {...riseIn} exit={riseIn.initial} />}
            >
                <header>
                    <DialogTitle>{t(deleting ? 'organize.deleteHost' : 'editor.review')}</DialogTitle>
                </header>
                <div className="content">
                    {editor.impact && (
                        <aside>
                            <TriangleAlert aria-hidden="true" />
                            {t(editor.impact)}
                        </aside>
                    )}
                    {preview && <Changes preview={preview} deleting={deleting} />}
                    {!preview && !error && <p role="status">{t('editor.previewing')}</p>}
                    {!preview && error && (
                        <p role="alert">{t(error === 'stale' ? 'editor.deleteChanged' : `editor.errors.${error}`)}</p>
                    )}
                </div>
                <FormActions>
                    <m.button type="button" className="back" disabled={saving} onClick={back} {...press}>
                        {t(deleting ? 'editor.cancel' : 'editor.back')}
                    </m.button>
                    {preview && deleting && (
                        <m.button
                            type="button"
                            className="destructive"
                            disabled={saving}
                            onClick={() => save(preview.id)}
                            {...press}
                        >
                            {t(saving ? 'editor.saving' : 'organize.deleteHost')}
                        </m.button>
                    )}
                    {preview && !deleting && (
                        <ShortcutButton
                            shortcut="save"
                            type="button"
                            className="primary"
                            disabled={saving}
                            onClick={() => save(preview.id)}
                        >
                            {t(saving ? 'editor.saving' : 'editor.save')}
                        </ShortcutButton>
                    )}
                </FormActions>
            </DialogContent>
        </Dialog>
    );
}
