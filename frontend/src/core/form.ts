import { createFormHook } from '@tanstack/react-form';
import { TextField } from '@/components/ui/field/field';
import { Form } from '@/components/ui/field/form';
import { fieldContext, formContext } from '@/components/ui/field/use-bound-field';

export const { useAppForm, useTypedAppFormContext } = createFormHook({
    fieldContext,
    formContext,
    fieldComponents: { TextField },
    formComponents: { Form },
});
