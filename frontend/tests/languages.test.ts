import { expect, it } from 'vitest';
import { preferredLanguage, translations } from '@/core/locales';
import { en } from '@/core/locales/en';

interface Labels {
    [key: string]: string | number | Labels;
}

function placeholders(labels: Labels, path = ''): [string, string[]][] {
    return Object.entries(labels).flatMap(([key, value]) =>
        typeof value === 'object'
            ? placeholders(value, `${path}${key}.`)
            : [[path + key, [...String(value).matchAll(/\{\w+\}/g)].map(([name]) => name).sort()]],
    );
}

it.each(Object.entries(translations))('fills the same values in %s as in English', async (_, { loader }) => {
    expect(placeholders(await loader())).toEqual(expect.arrayContaining(placeholders(en)));
});

it.each([
    [['pt-BR', 'en-US'], 'pt'],
    [['zh-Hans-CN'], 'zh'],
    [['nl-NL', 'de-DE', 'en'], 'de'],
    [['en-GB', 'fr'], 'en'],
    [['nl-NL'], 'en'],
    [[], 'en'],
    [['xx'], 'en'],
])('reads the languages %j as %s', (preferred, language) => {
    expect(preferredLanguage(preferred)).toBe(language);
});
