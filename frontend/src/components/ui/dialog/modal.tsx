import { Dialog, DialogBackdrop, DialogContent } from '@ui-sdk/react/dialog';
import { useIsPresent } from 'motion/react';
import * as m from 'motion/react-m';
import type { ComponentProps, ReactNode } from 'react';
import { fadeIn, riseIn } from '@/core/motion';
import './style.scss';

export interface ModalProps extends Pick<
    ComponentProps<typeof DialogContent>,
    'aria-busy' | 'initialFocus' | 'finalFocus'
> {
    className?: string;
    /** Work that closing would interrupt. */
    busy?: boolean;
    closeOnOutsidePress?: boolean;
    close: () => void;
    children: ReactNode;
}

export function Modal({ className = '', busy = false, closeOnOutsidePress, close, children, ...content }: ModalProps) {
    const present = useIsPresent();

    return (
        <Dialog
            open={present}
            container={document.body}
            dismissible={!busy}
            closeOnOutsidePress={closeOnOutsidePress}
            onOpenChange={(open) => {
                if (!open && present && !busy) close();
            }}
        >
            <DialogBackdrop render={<m.div {...fadeIn} exit={fadeIn.initial} />} />
            <DialogContent
                aria-busy={busy}
                {...content}
                inline={!('showPopover' in HTMLElement.prototype)}
                inert={!present}
                aria-hidden={!present}
                className={`modal ${className}`}
                render={<m.div {...riseIn} exit={riseIn.initial} />}
            >
                {children}
            </DialogContent>
        </Dialog>
    );
}
