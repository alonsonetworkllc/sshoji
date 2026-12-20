import { LocaleManager } from '@logosdx/localize';
import { en, type Strings } from '@/core/locales/en';
import { es } from '@/core/locales/es';

const current = navigator.language.split('-')[0] === 'es' ? 'es' : 'en';

document.documentElement.lang = current;

export const locale = new LocaleManager<Strings, 'en' | 'es'>({
    current,
    fallback: 'en',
    locales: {
        en: { code: 'en', text: 'English', labels: en },
        es: { code: 'es', text: 'Español', labels: es },
    },
});
