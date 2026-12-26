import { attempt } from '@logosdx/utils';
import { useCallback, useEffect, useState } from 'react';
import { readSettings, saveSettings } from '@/app/workspace/api';
import type { Preferences, Settings } from '@/app/workspace/types';

export function useSettings() {
    const [settings, setSettings] = useState<Settings>();
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [opened, setOpened] = useState(false);

    const request = useCallback(async (action: () => Promise<Settings>) => {
        const [result] = await attempt(action);

        setFailed(!result);

        if (result) setSettings(result);
    }, []);

    useEffect(() => {
        void request(readSettings);
    }, [request]);

    async function save(changes: Partial<Preferences>) {
        if (!settings || saving) return;

        const { terminal, hostSort, sortReversed, theme } = settings;

        setSaving(true);
        await request(() => saveSettings({ terminal, hostSort, sortReversed, theme, ...changes }));
        setSaving(false);
    }

    return {
        settings,
        failed,
        save,
        opened,
        // Reads again, because a terminal may have been installed or removed.
        open: () => {
            setOpened(true);
            void request(readSettings);
        },
        close: () => setOpened(false),
    };
}
