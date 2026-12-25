import type { ReactNode } from 'react';
import { Hint } from '@/components/ui/tooltip/hint';
import './tile.scss';

interface Props {
    name: string;
    label: string;
    checked: boolean;
    onChange: () => void;
    className?: string;
    children?: ReactNode;
}

/** One square choice in a radio group, named by its hint. */
export function RadioTile({ name, label, checked, onChange, className = '', children }: Props) {
    return (
        <Hint text={label}>
            <label className={`tile ${className}`}>
                <input type="radio" name={name} aria-label={label} checked={checked} onChange={onChange} />
                {children}
            </label>
        </Hint>
    );
}
