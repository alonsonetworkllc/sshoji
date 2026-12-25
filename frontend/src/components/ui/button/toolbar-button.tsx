import type { HTMLMotionProps } from 'motion/react';
import * as m from 'motion/react-m';
import type { ReactNode } from 'react';
import { Hint } from '@/components/ui/tooltip/hint';
import { press } from '@/core/motion';

interface Props extends Omit<HTMLMotionProps<'button'>, 'ref' | 'aria-label' | 'children'> {
    label: string;
    children: ReactNode;
}

/** An icon in a section header, which sets its look. */
export function ToolbarButton({ label, ...props }: Props) {
    return (
        <Hint text={label}>
            <m.button type="button" aria-label={label} {...props} {...press} />
        </Hint>
    );
}
