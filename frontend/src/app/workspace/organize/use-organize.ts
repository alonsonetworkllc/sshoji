import { useEffect, useRef } from 'react';
import { useMachine } from '@xstate/react';
import Joi from 'joi';
import { organization } from '@/app/workspace/organize/machine';
import type { Machine, Workspace, WorkspaceAction } from '@/app/workspace/types';
import { useAppForm } from '@/core/form';

export interface OrganizeProps {
    workspace: Workspace;
    machine: Machine | null;
    revision: string;
    onChange: (workspace: Workspace) => void;
    onClose: () => void;
}

export function useOrganize({ revision, onChange, workspace, machine }: OrganizeProps) {
    const [state, send] = useMachine(organization);
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        heading.current?.focus();
    }, [machine?.id]);
    const { confirmation, error } = state.context;
    const saved = state.matches('saved');
    const edit = () => send({ type: 'edit' });
    const save = (action: WorkspaceAction, reset?: (workspace: Workspace) => void) => {
        send({
            type: 'save',
            revision,
            action,
            committed: (result) => {
                reset?.(result);
                onChange(result);
            },
        });
    };
    return {
        heading,
        saved,
        error,
        saving: state.matches('saving'),
        changed: confirmation || error || saved ? edit : undefined,
        controls: { save, confirmation, cancel: edit, confirm: (key: string) => send({ type: 'confirm', key }) },
        detached: machine ? [] : workspace.machines.filter((item) => !item.attached),
        targets: machine
            ? []
            : workspace.machines.filter(
                  (item) =>
                      item.attached &&
                      !item.description &&
                      !item.icon &&
                      !item.annotations.length &&
                      !item.groups.length,
              ),
    };
}

export interface Controls {
    save: (action: WorkspaceAction, reset?: (workspace: Workspace) => void) => void;
    confirmation: string | null;
    confirm: (key: string) => void;
    cancel: () => void;
}

const details = Joi.object({
    description: Joi.string().allow('').max(1000).messages({ '*': 'organize.descriptionLimit' }),
    icon: Joi.string().allow('').max(64),
    groups: Joi.array().items(Joi.string()),
}).prefs({ abortEarly: false });

function defaults({ description, icon, groups }: Machine) {
    return { description, icon, groups };
}

export function useDetails(machine: Machine, save: Controls['save']) {
    const form = useAppForm({
        defaultValues: defaults(machine),
        validators: { onChange: details },
        onSubmit: ({ value, formApi }) =>
            save({ type: 'update_machine', id: machine.id, ...value }, (result) => {
                const updated = result.machines.find((item) => item.id === machine.id);
                if (updated) formApi.reset(defaults(updated));
            }),
    });
    return form;
}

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
