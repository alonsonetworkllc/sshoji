import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type { HostReport, SaveResult } from '@/app/hosts/types';
import { KeyList } from '@/app/keys/list/template';
import type { Inventory, KeyEntry } from '@/app/keys/types';
import { Providers } from '@/core/providers';

const file = '~/.ssh/config';
const report: HostReport = {
    revision: 'current',
    status: 'ready',
    createReason: null,
    diagnostics: [],
    blocks: [
        {
            kind: 'host',
            aliases: ['work'],
            file,
            line: 1,
            conditions: [],
            readOnly: null,
            settings: ['~/.ssh/keep', '~/Work Key'].map((value, index) => ({
                name: 'IdentityFile',
                file,
                line: index + 2,
                value,
            })),
        },
    ],
};
const key: KeyEntry = {
    path: '/home/example/Work Key',
    kind: 'private',
    status: 'locked',
    algorithm: 'ssh-ed25519',
    fingerprint: 'SHA256:sample',
    links: [{ row: 0, alias: 'work', origin: 'explicit', declared: '~/Work Key' }],
};
const inventory: Inventory = {
    revision: report.revision,
    partial: false,
    keys: [key, { ...key, path: '/tmp/other', links: [] }],
};

function open(data: Inventory = inventory, editing = false) {
    const onReload = vi.fn();
    const refreshKeys = vi.fn();
    const onSaved = vi.fn<(result: SaveResult) => void>();
    const onEditingChange = vi.fn();
    render(
        <Providers>
            <KeyList
                onImport={vi.fn()}
                importing={false}
                report={report}
                inventory={data}
                onReload={onReload}
                refreshKeys={refreshKeys}
                onSaved={onSaved}
                editing={editing}
                onEditingChange={onEditingChange}
            />
        </Providers>,
    );
    return { user: userEvent.setup(), onReload, refreshKeys, onSaved, onEditingChange };
}
const button = (name: string) => screen.getByRole('button', { name });
afterEach(() => {
    cleanup();
    clearMocks();
});

const pair = { path: '~/.ssh/work', publicPath: '~/.ssh/work.pub', fingerprint: 'SHA256:new' };

it('validates masked confirmation and refreshes keys only after generation', async () => {
    const invoke = vi.fn(() => pair);
    mockIPC(invoke);
    const { user, refreshKeys } = open();

    await user.click(button('Generate'));

    const dialog = within(screen.getByRole('dialog'));
    const submit = dialog.getByRole('button', { name: 'Generate' });
    const password = dialog.getByLabelText('Passphrase');
    const confirm = dialog.getByLabelText('Confirm passphrase');

    expect(password.getAttribute('type')).toBe('password');
    expect(confirm.getAttribute('type')).toBe('password');
    await user.type(dialog.getByLabelText('File name'), 'work');
    await user.type(dialog.getByLabelText('Public comment (optional)'), 'office');
    await user.click(submit);
    expect(dialog.getByText('Enter a passphrase or choose no encryption.')).toBeDefined();
    await user.type(password, 'test');
    await user.type(confirm, 'tes');
    await user.click(submit);
    expect(dialog.getByText('Passphrases do not match.')).toBeDefined();
    expect(invoke).not.toHaveBeenCalled();
    await user.type(confirm, 't');
    await user.click(submit);
    expect(await dialog.findByText(pair.fingerprint)).toBeDefined();
    expect(dialog.getByText(pair.path)).toBeDefined();
    expect(dialog.getByText(pair.publicPath)).toBeDefined();
    expect(dialog.queryByDisplayValue('test')).toBeNull();
    expect(invoke).toHaveBeenCalledWith('generate_key', {
        name: 'work',
        comment: 'office',
        passphrase: 'test',
        allowEmpty: false,
    });
    expect(refreshKeys).toHaveBeenCalledOnce();
});

it('opens a fresh form when Generate is pressed before the success dialog finishes exiting', async () => {
    mockIPC(() => pair);

    const { user } = open();
    const trigger = button('Generate');

    await user.click(trigger);

    const dialog = within(screen.getByRole('dialog'));

    await user.type(dialog.getByLabelText('File name'), 'work');
    await user.click(dialog.getByRole('checkbox'));
    await user.click(dialog.getByRole('button', { name: 'Generate' }));

    const done = await dialog.findByRole('button', { name: 'Done' });

    fireEvent.click(done);
    fireEvent.click(trigger);

    const next = within(await screen.findByRole('dialog', { name: 'Generate Ed25519 key' }));

    expect(next.getByLabelText('Passphrase')).toBeDefined();
    expect(next.queryByText(pair.fingerprint)).toBeNull();
});

it('limits public comments to 1024 UTF-8 bytes before invoking generation', async () => {
    const invoke = vi.fn(() => pair);
    mockIPC(invoke);

    const { user } = open();

    await user.click(button('Generate'));

    const dialog = within(screen.getByRole('dialog'));
    const submit = dialog.getByRole('button', { name: 'Generate' });
    const comment = dialog.getByLabelText('Public comment (optional)');

    await user.type(dialog.getByLabelText('File name'), 'work');
    await user.click(dialog.getByRole('checkbox'));
    await user.click(comment);
    await user.paste('é'.repeat(512) + 'x');
    await user.click(submit);
    expect(dialog.getByText(/1,024 bytes/)).toBeDefined();
    expect(invoke).not.toHaveBeenCalled();
    await user.click(comment);
    await user.keyboard('{End}{Backspace}');
    await user.click(submit);
    expect(await dialog.findByText(pair.fingerprint)).toBeDefined();
});

it('clears secrets on cancellation and requires explicit consent for an unencrypted pair', async () => {
    const invoke = vi.fn().mockRejectedValueOnce('collision').mockResolvedValue(pair);
    mockIPC(invoke);
    const { user, refreshKeys } = open();

    await user.click(button('Generate'));
    await user.type(screen.getByLabelText('Passphrase'), 'discard');
    await user.click(button('Cancel'));
    await waitFor(() => expect(screen.queryByLabelText('Passphrase')).toBeNull());
    expect(invoke).not.toHaveBeenCalled();
    await user.click(button('Generate'));

    const dialog = within(screen.getByRole('dialog'));
    const submit = dialog.getByRole('button', { name: 'Generate' });
    const name = dialog.getByLabelText('File name');

    expect(dialog.queryByDisplayValue('discard')).toBeNull();
    await user.type(name, '../work');
    await user.type(dialog.getByLabelText('Passphrase'), 'discard');
    await user.click(dialog.getByRole('checkbox'));
    await user.click(submit);
    expect(dialog.getByText('Enter a file name without a path.')).toBeDefined();
    expect(invoke).not.toHaveBeenCalled();
    await user.clear(name);
    await user.type(name, 'taken');
    await user.click(submit);
    expect(await dialog.findByText('Name in use. Choose another name.')).toBeDefined();
    expect(refreshKeys).not.toHaveBeenCalled();
    await user.clear(name);
    await user.type(name, 'work');
    await user.click(submit);
    expect(await dialog.findByText(pair.fingerprint)).toBeDefined();
    expect(invoke).toHaveBeenLastCalledWith('generate_key', {
        name: 'work',
        comment: '',
        passphrase: '',
        allowEmpty: true,
    });
});

it('keeps duplicate fingerprints separate and searches declared paths', async () => {
    const { user } = open();
    expect(screen.getByText('SHA256:sample')).toBeDefined();
    await user.click(button('/tmp/other'));
    expect(screen.getByText('SHA256:sample')).toBeDefined();
    expect(screen.getByText('No matching hosts')).toBeDefined();
    await user.type(screen.getByRole('searchbox'), '~/Work');
    expect(screen.getByText(key.path)).toBeDefined();
    expect(screen.queryByText('/tmp/other')).toBeNull();
});

it('removes only the selected declaration through review and approval', async () => {
    const saved: SaveResult = { report, backup: null, workspacePending: false };
    const invoke = vi.fn((command: string) =>
        command === 'save_host'
            ? saved
            : {
                  id: 'approved',
                  file,
                  line: 1,
                  earlier: [],
                  diff: [{ kind: 'remove', line: 3, text: 'IdentityFile "~/Work Key"' }],
              },
    );
    mockIPC(invoke);
    const { user, onSaved, onEditingChange } = open();
    await user.click(button('Remove from work'));
    expect(onEditingChange).toHaveBeenCalledWith(true);
    await user.click(button('Preview changes'));
    expect(invoke).toHaveBeenCalledWith('preview_host_block', {
        session: expect.objectContaining({ row: 0, draft: expect.objectContaining({ identities: ['~/.ssh/keep'] }) }),
    });
    expect(invoke).not.toHaveBeenCalledWith('save_host', expect.anything());
    await user.click(await screen.findByRole('button', { name: 'Save changes' }));
    expect(onSaved).toHaveBeenCalledWith(saved);
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
});

it('appends a locked key without replacing existing identities', async () => {
    const { user } = open();
    expect(screen.queryByRole('button', { name: `Assign ${key.path}` })).toBeNull();
    await user.click(button('/tmp/other'));
    await user.click(button('Assign /tmp/other'));
    await user.selectOptions(screen.getByRole('combobox'), '0');
    await user.click(button('Cancel'));
    await user.click(button('Assign /tmp/other'));
    await user.selectOptions(screen.getByRole('combobox'), '0');
    expect(screen.getByDisplayValue('~/.ssh/keep')).toBeDefined();
    expect(screen.getByDisplayValue('~/Work Key')).toBeDefined();
    expect(screen.getByDisplayValue('/tmp/other')).toBeDefined();
});

it('does not offer edits with stale rows or another active draft', () => {
    const { onReload } = open({ ...inventory, revision: 'old' });
    expect(screen.queryByRole('button', { name: /Remove from|Assign/ })).toBeNull();
    expect(onReload).not.toHaveBeenCalled();
    cleanup();
    open(inventory, true);
    for (const label of ['Choose file', 'Choose folder', 'Reload'])
        expect(button(label).hasAttribute('disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: /Remove from|Assign/ })).toBeNull();
});

it('distinguishes unexpanded references from files and never assigns path expressions', async () => {
    const path = '/tmp/%h';
    open({
        ...inventory,
        keys: [
            { ...key, path, kind: 'unknown', status: 'unresolved', fingerprint: null },
            ...[path, '/tmp/${USER}', '/tmp/%x', '/tmp/name\nkey', '/tmp/key?.pem', '/tmp/key*'].map((name) => ({
                ...key,
                path: name,
                links: [],
            })),
        ],
    });
    expect(screen.getByText('Unresolved reference')).toBeDefined();
    const user = userEvent.setup();
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(7);
    for (const row of rows) {
        await user.click(within(row).getByRole('button'));
        expect(screen.queryByRole('button', { name: /Assign/ })).toBeNull();
    }
});

it('reloads the shared report when cancelling a stale review', async () => {
    mockIPC((command) =>
        command === 'read_host_block'
            ? { text: 'Host work\n    IdentityFile "~/Work Key"\n' }
            : Promise.reject('stale'),
    );
    const { user, onReload } = open();
    await user.click(button('Remove from work'));
    await user.click(button('Preview changes'));
    await screen.findByRole('button', { name: 'Reload and keep draft' });
    await user.click(button('Cancel'));
    expect(onReload).toHaveBeenCalledOnce();
});

it('prevents edits in both views while a native picker is pending', async () => {
    const picker: { resolve?: (added: boolean) => void } = {};
    mockIPC(
        () =>
            new Promise<boolean>((resolve) => {
                picker.resolve = resolve;
            }),
    );
    const { user, onEditingChange, onReload } = open();
    await user.click(button('Choose folder'));
    expect(screen.queryByRole('button', { name: /Remove from|Assign/ })).toBeNull();
    expect(onEditingChange).toHaveBeenCalledWith(true);
    picker.resolve?.(true);
    await screen.findByRole('button', { name: 'Remove from work' });
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
    expect(onReload).toHaveBeenCalledOnce();
});

it('refreshes selected locations only after permission is granted', async () => {
    mockIPC((command) => command === 'choose_key_folder');
    const { user, onReload } = open();
    await user.click(button('Choose file'));
    expect(onReload).not.toHaveBeenCalled();
    await user.click(button('Choose folder'));
    expect(onReload).toHaveBeenCalledTimes(1);
});
