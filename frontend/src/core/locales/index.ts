import { LocaleManager } from '@logosdx/localize';
import { en, type Strings } from '@/core/locales/en';

// The user picks the language while the app runs, so each translation loads only when chosen.
export const translations = {
    es: { text: 'Español', loader: async () => (await import('@/core/locales/es')).es },
    pt: { text: 'Português', loader: async () => (await import('@/core/locales/pt')).pt },
    de: { text: 'Deutsch', loader: async () => (await import('@/core/locales/de')).de },
    fr: { text: 'Français', loader: async () => (await import('@/core/locales/fr')).fr },
    it: { text: 'Italiano', loader: async () => (await import('@/core/locales/it')).it },
    zh: { text: '简体中文', loader: async () => (await import('@/core/locales/zh')).zh },
    ja: { text: '日本語', loader: async () => (await import('@/core/locales/ja')).ja },
    ru: { text: 'Русский', loader: async () => (await import('@/core/locales/ru')).ru },
    uk: { text: 'Українська', loader: async () => (await import('@/core/locales/uk')).uk },
    hi: { text: 'हिन्दी', loader: async () => (await import('@/core/locales/hi')).hi },
} satisfies Record<string, LocaleManager.LazyLocale<Strings>>;

export type Language = 'en' | keyof typeof translations;

const languages = Object.keys(translations) as (keyof typeof translations)[];

export const locale = new LocaleManager<Strings, string>({
    current: 'en',
    fallback: 'en',
    locales: { en: { code: 'en', text: 'English', labels: en } },
});

for (const code of languages) locale.register(code, translations[code]);

/** The first language the user prefers that sshoji has, or English. */
export function preferredLanguage(preferred: readonly string[]): Language {
    for (const tag of preferred) {
        const base = tag.split('-')[0].toLowerCase();
        const match = base === 'en' ? base : languages.find((code) => code === base);

        if (match) return match;
    }

    return 'en';
}

/** Shows the chosen language, or the system's when none was chosen. */
export async function applyLanguage(chosen: string | null = null) {
    await locale.changeTo(preferredLanguage(chosen ? [chosen] : navigator.languages));
    document.documentElement.lang = locale.current;
}
