import type { ReactNode } from 'react';
import { Info, TriangleAlert } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover';
import { Hint } from '@/components/ui/tooltip/hint';
import './style.scss';

interface Props {
    label: string;
    warning?: boolean;
    children: ReactNode;
}

export function HelpPopover({ label, warning, children }: Props) {
    const Icon = warning ? TriangleAlert : Info;

    return (
        <Popover>
            <Hint text={label}>
                <PopoverTrigger type="button" className="info-button" data-warning={warning} aria-label={label}>
                    <Icon aria-hidden="true" />
                </PopoverTrigger>
            </Hint>
            <PopoverContent className="help-popover" aria-label={label} side="bottom" align="start" sideOffset={4}>
                {children}
            </PopoverContent>
        </Popover>
    );
}
