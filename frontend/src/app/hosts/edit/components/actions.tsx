import * as m from 'motion/react-m';
import type { useEditHost } from '@/app/hosts/edit/use-edit-host';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

export function EditorActions({
    editor,
    inline = false,
}: {
    editor: ReturnType<typeof useEditHost>;
    inline?: boolean;
}) {
    const { t } = useLocalize();

    const { preview, saving, cancel, dirty, needsReload, reloadTrigger, reload, reloading, inspecting, previewing } =
        editor;

    if (inline && editor.target !== null && !dirty && !preview && !needsReload) return null;

    const submit = inline ? 'editor.saveDraft' : 'editor.preview';

    return (
        <div className="actions">
            <m.button type="button" onClick={cancel} disabled={saving} {...press}>
                {t('editor.cancel')}
            </m.button>
            {needsReload && (
                <m.button
                    type="button"
                    className="primary"
                    ref={reloadTrigger}
                    onClick={reload}
                    disabled={reloading}
                    {...press}
                >
                    {t(reloading ? 'editor.reloading' : 'editor.reload')}
                </m.button>
            )}
            {!needsReload && (
                <m.button
                    type="submit"
                    ref={editor.reviewTrigger}
                    className="primary"
                    disabled={previewing || inspecting || editor.opening}
                    {...press}
                >
                    {t(previewing ? 'editor.previewing' : submit)}
                </m.button>
            )}
        </div>
    );
}
