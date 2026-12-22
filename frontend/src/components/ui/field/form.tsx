import type { PropsWithChildren } from 'react';
import { useFormContext } from '@/components/ui/field/use-bound-field';

export function Form({ children }: PropsWithChildren) {
    const form = useFormContext();

    return (
        <form
            className="form"
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                void form.handleSubmit();
            }}
        >
            {children}
        </form>
    );
}
