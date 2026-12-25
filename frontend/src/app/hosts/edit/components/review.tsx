import * as m from 'motion/react-m';
import { Changes } from '@/app/hosts/edit/components/changes';
import type { HostPreview } from '@/app/hosts/types';
import type { useEditHost } from '../use-edit-host';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { Callout } from '@/components/ui/callout/callout';
import { FormActions } from '@/components/ui/field/actions';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './review.scss';

interface Props {
    editor: ReturnType<typeof useEditHost>;
    preview: HostPreview | null;
    deleting?: boolean;
}

export function Review({ editor, preview, deleting = false }: Props) {
    const { t } = useLocalize();
    const { saving, save, reviewTrigger, error } = editor;
    const back = preview ? editor.back : editor.cancel;

    return (
        <ActionDialog
            className="review"
            title={t(deleting ? 'organize.deleteHost' : 'editor.review')}
            busy={saving}
            aria-busy={saving || editor.previewing}
            close={back}
            closeOnOutsidePress={false}
            initialFocus=".back"
            finalFocus={() => editor.reloadTrigger.current ?? reviewTrigger.current}
        >
            <div className="content">
                {editor.impact && <Callout>{t(editor.impact)}</Callout>}
                {preview && <Changes preview={preview} deleting={deleting} />}
                {!preview && !error && <p role="status">{t('editor.previewing')}</p>}
                {!preview && error && (
                    <p role="alert">{t(error === 'stale' ? 'editor.deleteChanged' : `editor.errors.${error}`)}</p>
                )}
            </div>
            <FormActions>
                <m.button type="button" className="back" disabled={saving} onClick={back} {...press}>
                    {t(deleting ? 'app.cancel' : 'editor.back')}
                </m.button>
                {preview && deleting && (
                    <m.button
                        type="button"
                        className="danger"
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
        </ActionDialog>
    );
}
