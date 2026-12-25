import { en } from '@/app/connections/locales/en';

export type ActionError = keyof typeof en.errors;

function isActionError(value: string): value is ActionError {
    return Object.hasOwn(en.errors, value);
}

export function actionError(error: unknown): ActionError {
    if (typeof error === 'string' && isActionError(error)) return error;

    return 'failed';
}
