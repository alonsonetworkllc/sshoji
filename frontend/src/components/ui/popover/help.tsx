import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover';
import { Hint } from '@/components/ui/tooltip/hint';
import './style.scss';

interface Props {
    label: string;
    children: ReactNode;
}

export function HelpPopover({ label, children }: Props) {
    return (
        <Popover>
            <Hint text={label}>
                <PopoverTrigger type="button" className="info-button" aria-label={label}>
                    <Info aria-hidden="true" />
                </PopoverTrigger>
            </Hint>
            <PopoverContent className="help-popover" aria-label={label} side="bottom" align="start" sideOffset={4}>
                {children}
            </PopoverContent>
        </Popover>
    );
}
