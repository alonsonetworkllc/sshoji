import { AnimatePresence } from 'motion/react';
import { DirectiveModal } from '@/app/hosts/directives/template';
import type { useEditHost } from '../use-edit-host';
import { useLocalize } from '@/core/providers';

export function Sheet({ editor }: { editor: ReturnType<typeof useEditHost> }) {
    const { t } = useLocalize();
    const { dialog, apply, dismiss, trigger, reloadTrigger, applying, reloading, error, reload } = editor;

    return (
        <AnimatePresence>
            {dialog !== null && (
                <DirectiveModal
                    text={dialog}
                    onApply={apply}
                    onCancel={dismiss}
                    finalFocus={() => reloadTrigger.current ?? trigger.current}
                    busy={applying || reloading}
                    onReload={error === 'stale' || error === 'readOnly' ? reload : undefined}
                    error={error ? t(`editor.errors.${error}`) : null}
                />
            )}
        </AnimatePresence>
    );
}
