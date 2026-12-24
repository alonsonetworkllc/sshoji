import Joi from 'joi';
import type { Controls } from '@/app/workspace/organize/use-organize';
import type { WorkspaceAction } from '@/app/workspace/types';
import { limitedText } from '@/app/workspace/organize/limited-text';
import { useAppForm } from '@/core/form';

const schemas = {
    annotation: Joi.object({
        text: limitedText(4000, 'organize.noteLimit'),
    }).prefs({ abortEarly: false }),
    target: Joi.object({ text: Joi.string().required().messages({ '*': 'organize.choose' }) }).prefs({
        abortEarly: false,
    }),
};

export function useEntry(
    kind: keyof typeof schemas,
    text: string,
    submit: (text: string) => WorkspaceAction,
    save: Controls['save'],
) {
    return useAppForm({
        defaultValues: { text },
        validators: { onChange: schemas[kind], onMount: schemas[kind] },
        onSubmit: ({ value, formApi }) => {
            const text = value.text.trim();

            if (!text || formApi.state.isDefaultValue) return;

            const action = submit(text);

            save(action, (result) => {
                if (action.type === 'save_annotation') {
                    const machine = result.machines.find((item) => item.id === action.id);

                    formApi.reset({
                        text: machine?.annotations.find((note) => note.number === action.number)?.text ?? '',
                    });
                }
            });
        },
    });
}
