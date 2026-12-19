import type { MotionProps, Transition } from 'motion/react';

export const snap: Transition = { type: 'spring', bounce: 0, visualDuration: 0.2 };
export const press: MotionProps = {
    whileTap: { scale: 0.97 },
    transition: { type: 'spring', bounce: 0, visualDuration: 0.1 },
};
export const fadeIn: MotionProps = { initial: { opacity: 0 }, animate: { opacity: 1 } };
export const riseIn: MotionProps = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 } };
