import * as m from 'motion/react-m';
import type { useEditHost } from '@/app/hosts/edit/use-edit-host';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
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
            <ShortcutButton shortcut="cancel" type="button" onClick={cancel} disabled={saving}>
                {t('editor.cancel')}
            </ShortcutButton>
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
                <ShortcutButton
                    shortcut="save"
                    type="submit"
                    ref={editor.reviewTrigger}
                    className="primary"
                    disabled={previewing || inspecting || editor.opening}
                >
                    {t(previewing ? 'editor.previewing' : submit)}
                </ShortcutButton>
            )}
        </div>
    );
}
