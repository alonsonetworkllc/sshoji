import { configure } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
// Hints take a second to show, which is also the default limit.
configure({ asyncUtilTimeout: 3000 });

// jsdom has no scrolling implementation for menu focus.
if (!HTMLElement.prototype.scrollIntoView) {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
}
