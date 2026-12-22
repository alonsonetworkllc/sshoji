import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props<T> {
    value: T;
    selected: T[];
    onChange: (next: T[]) => void;
    icon: ReactNode;
    label: string;
    detail?: string;
}

export function PickerChoice<T>({ value, selected, onChange, icon, label, detail }: Props<T>) {
    function toggle(checked: boolean) {
        onChange(checked ? [...selected, value] : selected.filter((item) => item !== value));
    }

    return (
        <Checkbox
            className="choice"
            checked={selected.includes(value)}
            onCheckedChange={(next) => toggle(next === true)}
        >
            <span className="glyph" aria-hidden="true">
                {icon}
            </span>
            <span>
                {label}
                {detail && <small>{detail}</small>}
            </span>
            <CheckboxIndicator className="mark">
                <Check aria-hidden="true" />
            </CheckboxIndicator>
        </Checkbox>
    );
}
