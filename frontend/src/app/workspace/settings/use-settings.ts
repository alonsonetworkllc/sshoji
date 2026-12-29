import { attempt } from '@logosdx/utils';
import { useCallback, useEffect, useState } from 'react';
import { readSettings, saveSettings } from '@/app/workspace/api';
import type { Preferences, Settings } from '@/app/workspace/types';
import { applyLanguage } from '@/core/locales';

export function useSettings() {
    const [settings, setSettings] = useState<Settings>();
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [opened, setOpened] = useState<'settings' | 'welcome'>();

    const request = useCallback(async (action: () => Promise<Settings>) => {
        const [result] = await attempt(action);

        setFailed(!result);

        if (result) setSettings(result);

        return result;
    }, []);

    useEffect(() => {
        void request(readSettings).then((result) => {
            if (result?.firstStart) setOpened('welcome');
        });
    }, [request]);

    async function save(changes: Partial<Preferences>) {
        if (!settings || saving) return;

        const { terminal, hostSort, sortReversed, theme, language } = settings;

        setSaving(true);

        const saved = await request(() =>
            saveSettings({ terminal, hostSort, sortReversed, theme, language, ...changes }),
        );

        if (saved && changes.language) await applyLanguage(saved.language);

        setSaving(false);
    }

    return {
        settings,
        failed,
        save,
        opened,
        // Reads again, because a terminal may have been installed or removed.
        open: () => {
            setOpened('settings');
            void request(readSettings);
        },
        close: () => {
            setOpened(undefined);

            // Closing the welcome without a choice still counts, so it never shows twice.
            if (settings?.firstStart) void save({});
        },
    };
}
