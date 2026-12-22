import { createContext } from 'react';

export interface RowSelectionContext {
    register: (kind: 'host' | 'key', id: string) => () => void;
    items: (kind: 'host' | 'key', id: string, shift: boolean) => string[];
}

export const RowSelection = createContext<RowSelectionContext | null>(null);
