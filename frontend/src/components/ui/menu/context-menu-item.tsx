import { useId, type PropsWithChildren, type ReactNode } from 'react';
import { MenuItem } from '@ui-sdk/react/menu';
import { Check } from 'lucide-react';

interface Props extends PropsWithChildren {
    icon?: ReactNode;
    checked?: boolean;
    disabled?: boolean;
    destructive?: boolean;
    onSelect?: () => void;
}

export function ContextMenuItem({ icon, checked, disabled, destructive, onSelect, children }: Props) {
    return (
        <MenuItem
            value={useId()}
            disabled={disabled}
            className={destructive ? 'destructive' : undefined}
            onSelect={onSelect}
        >
            {icon || <span className="mark" />}
            <span>{children}</span>
            {checked && <Check className="trailing" aria-hidden="true" />}
        </MenuItem>
    );
}
