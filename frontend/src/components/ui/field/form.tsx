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
                // A dialog opened from inside another form is still its child in React.
                event.stopPropagation();
                void form.handleSubmit();
            }}
        >
            {children}
        </form>
    );
}
