import type { ReactNode } from 'react';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';
import { MachineIcon } from './icon';

interface Props {
    icon?: string;
    color?: string;
    fallback: ReactNode;
    disabled: boolean;
    open: () => void;
}

export function AppearanceButton({ icon, color, fallback, disabled, open }: Props) {
    const { t } = useLocalize();
    const label = t('organize.appearance');

    return (
        <Hint text={label}>
            <button
                type="button"
                className={`symbol group-icon ${color ?? ''}`}
                disabled={disabled}
                aria-label={label}
                aria-haspopup="dialog"
                onDoubleClick={open}
                onClick={(event) => {
                    if (event.detail === 0) open();
                }}
                onContextMenu={(event) => {
                    event.preventDefault();

                    if (!disabled) open();
                }}
            >
                {icon ? <MachineIcon name={icon} /> : fallback}
            </button>
        </Hint>
    );
}
