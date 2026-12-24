import { reach, type PathLeaves } from '@logosdx/utils';
import { createFormHookContexts, useStore } from '@tanstack/react-form';
import { en, type Strings } from '@/core/locales/en';
import { useLocalize } from '@/core/providers';

export const { fieldContext, formContext, useFieldContext, useFormContext } = createFormHookContexts();

function isMessage(key: unknown): key is PathLeaves<Strings> {
    return typeof key === 'string' && typeof reach<Record<string, unknown>, string>(en, key) === 'string';
}

function messageKey(error: unknown) {
    const key = error && typeof error === 'object' && 'message' in error ? error.message : error;

    return isMessage(key) ? key : 'validation.invalid';
}

export function useBoundField<Value = string>({ immediate = false } = {}) {
    const { t } = useLocalize();
    const field = useFieldContext<Value>();
    const submitted = useStore(field.form.store, (state) => state.submissionAttempts > 0);
    const { isBlurred, errors } = field.state.meta;
    const error = (immediate || isBlurred || submitted) && errors.length ? t(messageKey(errors[0])) : null;

    return { field, error };
}
