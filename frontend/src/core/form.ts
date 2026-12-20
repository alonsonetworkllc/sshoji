import { createFormHook } from '@tanstack/react-form';
import { Form, TextField } from '@/components/ui/field/field';
import { fieldContext, formContext } from '@/components/ui/field/use-bound-field';

export const { useAppForm, useTypedAppFormContext } = createFormHook({
    fieldContext,
    formContext,
    fieldComponents: { TextField },
    formComponents: { Form },
});
