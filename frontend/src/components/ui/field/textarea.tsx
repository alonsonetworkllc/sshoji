import { FieldControl } from '@ui-sdk/react/field';
import type { KeyboardEvent } from 'react';
import { FieldShell } from './shell';
import { useBoundField } from './use-bound-field';

function saveOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    // WebKit reports 229 for the Return that confirms text from an input method.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;

    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
}

/** Enter saves and Shift+Enter adds a line. Errors show while typing, so its only rule should be a length limit. */
export function TextAreaField({ label }: { label: string }) {
    const { field, error } = useBoundField({ immediate: true });

    return (
        <FieldShell name={field.name} error={error} label={label} className="multiline">
            <FieldControl
                render={
                    <textarea
                        rows={1}
                        placeholder={label}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onKeyDown={saveOnEnter}
                        onChange={(event) => field.handleChange(event.target.value)}
                    />
                }
            />
        </FieldShell>
    );
}
