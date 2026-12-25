import type { HTMLMotionProps } from 'motion/react';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import './style.scss';

export function LinkButton(props: Omit<HTMLMotionProps<'button'>, 'className'>) {
    return <m.button type="button" {...props} className="link-button" {...press} />;
}
