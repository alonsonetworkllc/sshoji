import { MotionGlobalConfig } from 'motion/react';
import { vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;

// jsdom has no scrolling implementation for menu focus.
if (!HTMLElement.prototype.scrollIntoView) {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
}
