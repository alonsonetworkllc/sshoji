import { LayoutGroup } from 'motion/react';
import * as m from 'motion/react-m';
import { useId, type ReactNode } from 'react';
import './style.scss';

export interface SegmentOption<Value extends string = string> {
    value: Value;
    label: string;
    icon?: ReactNode;
    disabled?: boolean;
}

interface Props<Value extends string> {
    options: readonly SegmentOption<Value>[];
    value: string;
    onChange: (value: Value) => void;
    onLeave?: () => void;
    label?: string;
    compact?: boolean;
}

export function SegmentOptions<Value extends string>({
    options,
    value,
    onChange,
    onLeave,
    label,
    compact,
}: Props<Value>) {
    const id = useId();

    return (
        <LayoutGroup id={id}>
            <div
                className={compact ? 'segments compact' : 'segments'}
                role={label ? 'radiogroup' : undefined}
                aria-label={label}
                onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) onLeave?.();
                }}
            >
                {options.map((option) => (
                    <label key={option.value}>
                        <input
                            type="radio"
                            name={id}
                            value={option.value}
                            checked={value === option.value}
                            disabled={option.disabled}
                            onChange={() => onChange(option.value)}
                        />
                        {value === option.value && (
                            <m.span aria-hidden="true" className="indicator" layoutId="selection" />
                        )}
                        <span className="caption">
                            {option.icon}
                            {option.label}
                        </span>
                    </label>
                ))}
            </div>
        </LayoutGroup>
    );
}
