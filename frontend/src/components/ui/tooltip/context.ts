import { createContext } from 'react';
import type { TooltipController } from '@ui-sdk/react/tooltip';

export const HintContext = createContext<TooltipController<string> | null>(null);
