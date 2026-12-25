import { useEffect, useLayoutEffect, useRef } from 'react';
import { useMachine } from '@xstate/react';
import { organization } from '@/app/workspace/organize/machine';
import type { Machine, Workspace, WorkspaceAction } from '@/app/workspace/types';

export interface OrganizeProps {
    workspace: Workspace;
    machine: Machine | null;
    revision: string;
    onChange: (workspace: Workspace) => void;
    onClose?: () => void;
    showAlias?: boolean;
    disabled?: boolean;
    trackDraft?: () => () => void;
}

function canReceiveNotes(machine: Machine) {
    return (
        machine.attached &&
        !machine.description &&
        !machine.icon &&
        !machine.color &&
        !machine.annotations.length &&
        !machine.groups.length &&
        !machine.favorite &&
        !machine.forwards.length
    );
}

export function useDraft(active: boolean, track?: () => () => void) {
    useLayoutEffect(() => {
        if (active) return track?.();
    }, [active, track]);
}

export function useOrganize({ revision, onChange, workspace, machine, trackDraft }: OrganizeProps) {
    const [state, send] = useMachine(organization);
    const heading = useRef<HTMLHeadingElement>(null);

    useDraft(state.matches('saving'), trackDraft);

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
        controls: {
            save,
            confirmation,
            trackDraft,
            cancel: edit,
            confirm: (key: string) => send({ type: 'confirm', key }),
        },
        detached: machine ? [] : workspace.machines.filter((item) => !item.attached),
        targets: machine ? [] : workspace.machines.filter(canReceiveNotes),
    };
}

export interface Controls {
    trackDraft?: () => () => void;
    save: (action: WorkspaceAction, reset?: (workspace: Workspace) => void) => void;
    confirmation: string | null;
    confirm: (key: string) => void;
    cancel: () => void;
}
