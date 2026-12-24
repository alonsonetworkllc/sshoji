import { Import } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { fadeIn, snap } from '@/core/motion';
import { useLocalize } from '@/core/providers';

// Open dialogs sit in the browser's top layer, so the overlay has to join it to cover them.
const show = (element: HTMLDivElement | null) => element?.showPopover?.();

export function DropTarget({ visible }: { visible: boolean }) {
    const { t } = useLocalize();

    return (
        <AnimatePresence>
            {visible && (
                <m.div
                    className="drop-target"
                    popover="manual"
                    ref={show}
                    aria-hidden="true"
                    {...fadeIn}
                    exit={fadeIn.initial}
                    transition={snap}
                >
                    <div>
                        <Import aria-hidden="true" />
                        <strong>{t('keys.drop')}</strong>
                        <small>{t('keys.dropInfo')}</small>
                    </div>
                </m.div>
            )}
        </AnimatePresence>
    );
}
