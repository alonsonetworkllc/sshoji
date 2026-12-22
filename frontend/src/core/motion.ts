import type { MotionProps, Transition } from 'motion/react';

export const snap: Transition = { type: 'tween', duration: 0.15, ease: 'easeOut' };

export const press: MotionProps = {
    whileTap: { scale: 0.97 },
    transition: { type: 'spring', bounce: 0, visualDuration: 0.1 },
};

export const fadeIn = { initial: { opacity: 0 }, animate: { opacity: 1 } } satisfies MotionProps;

export const riseIn = { initial: { opacity: 0, y: 4 }, animate: { opacity: 1, y: 0 } } satisfies MotionProps;
