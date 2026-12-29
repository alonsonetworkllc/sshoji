import { mockIPC as mockTauri } from '@tauri-apps/api/mocks';
import type { Settings } from '@/app/workspace/types';

export const settings: Settings = {
    terminal: 'warp',
    hostSort: 'config',
    sortReversed: false,
    theme: 'system',
    language: null,
    terminals: ['warp', 'terminal'],
    firstStart: false,
};

/** The facts of a machine that was never starred, connected or forwarded. */
export const unused = { favorite: false, lastConnected: null, forwards: [] };

/** Answers what the host list always reads, so a test only handles the commands it is about. */
export const mockIPC: typeof mockTauri = (handler, options) =>
    mockTauri((command, args) => {
        if (command === 'read_settings') return settings;

        if (command === 'read_forwards') return [];

        if (command.startsWith('plugin:event|')) return 0;

        return handler(command, args);
    }, options);
