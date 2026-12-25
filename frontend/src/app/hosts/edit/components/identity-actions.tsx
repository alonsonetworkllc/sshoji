import { ArrowDown, ArrowUp, CircleMinus } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';

interface Props {
    index: number;
    count: number;
    disabled?: boolean;
    move: (index: number, to: number) => void;
    remove: (index: number) => void;
    children?: ReactNode;
}

export function IdentityActions({ index, count, disabled = false, move, remove, children }: Props) {
    const { t } = useLocalize();
    const number = index + 1;

    return (
        <div className="icon-actions">
            {children}
            <IconButton
                label={t('editor.moveUp', { number })}
                disabled={disabled || index === 0}
                onClick={() => move(index, index - 1)}
            >
                <ArrowUp aria-hidden="true" />
            </IconButton>
            <IconButton
                label={t('editor.moveDown', { number })}
                disabled={disabled || index === count - 1}
                onClick={() => move(index, index + 1)}
            >
                <ArrowDown aria-hidden="true" />
            </IconButton>
            <IconButton
                className="danger"
                label={t('editor.removeIdentity', { number })}
                hint={t('editor.detachIdentity', { number })}
                disabled={disabled}
                onClick={() => remove(index)}
            >
                <CircleMinus aria-hidden="true" />
            </IconButton>
        </div>
    );
}
