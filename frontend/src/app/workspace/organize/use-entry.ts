import Joi from 'joi';
import type { Controls } from '@/app/workspace/organize/use-organize';
import type { WorkspaceAction } from '@/app/workspace/types';
import { useAppForm } from '@/core/form';

function required(limit: number, message: string) {
    return Joi.object({ text: Joi.string().required().pattern(/\S/).max(limit).messages({ '*': message }) }).prefs({
        abortEarly: false,
    });
}

const schemas = {
    group: required(80, 'organize.groupLimit'),
    annotation: required(4000, 'organize.noteLimit'),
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
            const action = submit(value.text.trim());

            save(action, (result) => {
                if (action.type === 'save_group') {
                    formApi.reset({ text: result.groups.find((group) => group.id === action.id)?.name ?? '' });
                } else if (action.type === 'save_annotation') {
                    const machine = result.machines.find((item) => item.id === action.id);

                    formApi.reset({
                        text: machine?.annotations.find((note) => note.number === action.number)?.text ?? '',
                    });
                }
            });
        },
    });
}
