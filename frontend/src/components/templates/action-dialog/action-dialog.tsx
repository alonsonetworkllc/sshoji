import { DialogTitle } from '@ui-sdk/react/dialog';
import { Modal, type ModalProps } from '@/components/ui/dialog/modal';
import './style.scss';

interface Props extends ModalProps {
    title: string;
    subtitle?: string;
}

/** A titled dialog. Its children are a `.form-body` and FormActions, or a form holding both. */
export function ActionDialog({ title, subtitle, className = '', children, ...modal }: Props) {
    return (
        <Modal {...modal} className={`action-dialog ${className}`}>
            <header>
                <DialogTitle>{title}</DialogTitle>
                {subtitle && <code dir="ltr">{subtitle}</code>}
            </header>
            {children}
        </Modal>
    );
}
