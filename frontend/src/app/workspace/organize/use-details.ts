import Joi from 'joi';
import type { Controls } from '@/app/workspace/organize/use-organize';
import type { Machine } from '@/app/workspace/types';
import { limitedText } from '@/app/workspace/organize/limited-text';
import { useAppForm } from '@/core/form';

const details = Joi.object({
    description: limitedText(1000, 'organize.descriptionLimit'),
    icon: Joi.string().allow('').max(64),
    color: Joi.string().allow(''),
    groups: Joi.array().items(Joi.string()),
}).prefs({ abortEarly: false });

function defaults({ description, icon, groups, color }: Machine) {
    return { description, icon, groups, color };
}

export function useDetails(machine: Machine, save: Controls['save']) {
    return useAppForm({
        defaultValues: defaults(machine),
        validators: { onChange: details },
        onSubmit: ({ value, formApi }) => {
            if (formApi.state.isDefaultValue) return;

            save({ type: 'update_machine', id: machine.id, ...value }, (result) => {
                const updated = result.machines.find((item) => item.id === machine.id);

                if (updated) formApi.reset(defaults(updated));
            });
        },
    });
}
