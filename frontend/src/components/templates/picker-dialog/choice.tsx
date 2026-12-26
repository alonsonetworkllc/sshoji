import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox';
import { Check } from 'lucide-react';
import * as m from 'motion/react-m';
import type { ReactNode } from 'react';
import { press } from '@/core/motion';

export interface PickerItem {
    id: string;
    label: string;
    detail?: string;
    icon: ReactNode;
    disabled?: boolean;
}

interface Props {
    item: PickerItem;
    /** Leave out when one click picks the item and closes the picker. */
    checked?: boolean;
    onSelect: (id: string) => void;
}

export function PickerChoice({ item: { id, label, detail, icon, disabled }, checked, onSelect }: Props) {
    const content = (
        <>
            <span className="glyph" aria-hidden="true">
                {icon}
            </span>
            <span>
                {label}
                {detail && <small>{detail}</small>}
            </span>
        </>
    );

    if (checked === undefined)
        return (
            <m.button type="button" className="choice" disabled={disabled} onClick={() => onSelect(id)} {...press}>
                {content}
            </m.button>
        );

    return (
        <Checkbox className="choice" checked={checked} disabled={disabled} onCheckedChange={() => onSelect(id)}>
            {content}
            <CheckboxIndicator className="mark">
                <Check aria-hidden="true" />
            </CheckboxIndicator>
        </Checkbox>
    );
}
