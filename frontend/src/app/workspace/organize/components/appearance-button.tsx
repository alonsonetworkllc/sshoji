import type { LucideIcon } from 'lucide-react';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';
import { MachineIcon } from './icon';

interface Props {
    icon?: string;
    color?: string;
    fallback: LucideIcon;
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
                <MachineIcon name={icon} fallback={fallback} />
            </button>
        </Hint>
    );
}
