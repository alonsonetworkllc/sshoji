import { createPointerDrag } from '@/components/ui/drag/pointer-drag';

/** Files leave one pane, named by its place, and land in the other. */
export const { registerDropTarget, usePointerDrag } = createPointerDrag<{ place: string; ids: string[] }>();
