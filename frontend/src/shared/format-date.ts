export function formatDate(seconds: number | null, locale: string) {
    if (seconds === null) return '';

    return new Date(seconds * 1000).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}
