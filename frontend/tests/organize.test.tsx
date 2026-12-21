import { useState } from 'react';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { Organize } from '@/app/workspace/organize/template';
import type { Machine, Workspace } from '@/app/workspace/types';
import { Providers } from '@/core/providers';

const host: Machine = {
    id: 'm',
    alias: 'reports',
    file: 'config',
    attached: true,
    description: '',
    icon: '',
    annotations: [],
    groups: [],
};
const group = { id: 'g', name: 'Production' };

function open(initial: Workspace, manage = false) {
    function Page() {
        const [workspace, setWorkspace] = useState(initial);
        return (
            <Organize
                workspace={workspace}
                machine={manage ? null : (workspace.machines[0] ?? null)}
                revision="rev"
                onChange={setWorkspace}
                onClose={vi.fn()}
            />
        );
    }
    render(
        <Providers>
            <Page />
        </Providers>,
    );
    return userEvent.setup();
}

afterEach(() => {
    cleanup();
    clearMocks();
});

it('saves overlapping memberships, description and icon for one alias', async () => {
    const groups = [group, { id: 'b', name: 'Finance' }];
    const changes = { description: 'Quarterly', icon: 'database', groups: ['b', 'g'] };
    const invoke = vi.fn().mockResolvedValue({ machines: [{ ...host, ...changes }], groups });
    mockIPC(invoke);
    const user = open({ machines: [{ ...host, groups: ['b'] }], groups });
    await user.type(screen.getByLabelText('Description'), 'Quarterly');
    await user.click(screen.getByLabelText('Database'));
    await user.click(screen.getByLabelText('Production'));
    await user.click(screen.getByText('Save details'));
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledWith('update_machine', { revision: 'rev', id: 'm', ...changes });
    expect(screen.getByRole('checkbox', { name: 'Finance', checked: true })).toBeTruthy();
});

it('creates, edits and removes an individually numbered annotation', async () => {
    const saved = (text: string) => ({ machines: [{ ...host, annotations: [{ number: 7, text }] }], groups: [] });
    const empty = { machines: [host], groups: [] };
    const invoke = vi
        .fn()
        .mockResolvedValueOnce(saved('First'))
        .mockResolvedValueOnce(saved('Next'))
        .mockResolvedValue(empty);
    mockIPC(invoke);
    const user = open(empty);
    await user.type(screen.getByLabelText('New annotation'), 'First');
    await user.click(screen.getByText('Add annotation'));
    const note = await screen.findByLabelText('Annotation #7');
    expect(invoke).toHaveBeenCalledWith('save_annotation', { id: 'm', revision: 'rev', number: null, text: 'First' });
    await user.clear(note);
    await user.type(note, 'Next');
    await user.click(screen.getByText('Save annotation'));
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledWith('save_annotation', { id: 'm', revision: 'rev', number: 7, text: 'Next' });
    await user.click(screen.getByText('Delete annotation'));
    await user.click(screen.getByText('Confirm deletion'));
    await screen.findByText('Saved');
    expect(screen.queryByLabelText('Annotation #7')).toBeNull();
    expect(invoke).toHaveBeenCalledWith('delete_annotation', { revision: 'rev', id: 'm', number: 7 });
});

it('saves the selected annotation without losing a new draft or editing another note', async () => {
    const first = { number: 2, text: 'Owner' };
    const next = { number: 7, text: 'Hours' };
    const workspace = (text: string): Workspace => ({
        machines: [{ ...host, annotations: [first, { ...next, text }] }],
        groups: [],
    });
    const invoke = vi.fn().mockResolvedValue(workspace('Hours: 9–5'));
    mockIPC(invoke);
    const user = open(workspace(next.text));
    await user.type(screen.getByLabelText('New annotation'), 'Draft');
    await user.type(screen.getByLabelText('Annotation #7'), ': 9–5');
    await user.click(screen.getByRole('button', { name: /Save annotation.*#7/ }));
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledWith('save_annotation', {
        id: 'm',
        revision: 'rev',
        number: 7,
        text: 'Hours: 9–5',
    });
    expect(screen.getByDisplayValue('Draft')).toBeTruthy();
    expect(screen.getByDisplayValue('Owner')).toBeTruthy();
});

it('creates, renames and deletes a group without changing hosts', async () => {
    const empty = { machines: [host], groups: [] };
    const invoke = vi
        .fn()
        .mockResolvedValueOnce({ ...empty, groups: [group] })
        .mockResolvedValueOnce({ ...empty, groups: [{ ...group, name: 'Live' }] })
        .mockResolvedValue(empty);
    mockIPC(invoke);
    const user = open(empty, true);
    await user.type(screen.getByLabelText('New group'), 'Production');
    await user.click(screen.getByText('Create group'));
    const name = await screen.findByDisplayValue('Production');
    expect(invoke).toHaveBeenCalledWith('save_group', { revision: 'rev', id: null, name: 'Production' });
    await user.clear(name);
    await user.type(name, 'Live');
    await user.click(screen.getByText('Rename group'));
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledWith('save_group', { revision: 'rev', id: 'g', name: 'Live' });
    await user.click(screen.getByText('Delete group'));
    await user.click(screen.getByText('Confirm deletion'));
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledWith('delete_group', { revision: 'rev', id: 'g' });
    expect(screen.queryByDisplayValue('Live')).toBeNull();
});

it('offers only empty targets and keeps detached notes visible on failure', async () => {
    const invoke = vi.fn().mockRejectedValue('stale');
    mockIPC(invoke);
    const user = open(
        {
            machines: [
                host,
                { ...host, id: 'busy', alias: 'used', icon: 'server' },
                { ...host, id: 'old', attached: false, alias: 'before', annotations: [{ number: 1, text: 'Keep me' }] },
            ],
            groups: [],
        },
        true,
    );
    expect(screen.queryByRole('option', { name: /used/ })).toBeNull();
    await user.selectOptions(screen.getByRole('combobox'), 'm');
    await user.click(screen.getByText('Reassign'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/reload/i);
    expect(screen.getByText('Keep me')).toBeTruthy();
    expect(invoke).toHaveBeenCalledWith('reassign_machine', { revision: 'rev', id: 'old', target: 'm' });
});

it('requires a destination before moving detached data and retires the old entry on success', async () => {
    const old = { ...host, id: 'old', alias: 'previous', attached: false, description: 'Payroll' };
    const invoke = vi.fn().mockResolvedValue({ machines: [{ ...host, description: old.description }], groups: [] });
    mockIPC(invoke);
    const user = open({ machines: [host, old], groups: [] }, true);
    await user.click(screen.getByText('Reassign'));
    await screen.findByRole('alert');
    expect(invoke).not.toHaveBeenCalled();
    await user.selectOptions(screen.getByRole('combobox'), 'm');
    await user.click(screen.getByText('Reassign'));
    await screen.findByText('Saved');
    expect(screen.queryByText('previous')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
});
