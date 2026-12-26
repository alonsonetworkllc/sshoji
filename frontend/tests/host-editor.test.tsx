import { StrictMode } from 'react';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { HostEditor } from '@/app/hosts/edit/template';
import type { BlockView, EditorSession, HostPreview, HostReport, SaveResult } from '@/app/hosts/types';
import { Providers } from '@/core/providers';

const session: EditorSession = {
    revision: 'original',
    row: 0,
    draft: {
        alias: 'reports',
        destination: 'reports.example.org',
        user: 'analyst',
        port: '',
        identities: ['~/.ssh/old', '~/.ssh/second'],
    },
};
const original = {
    text: 'Host reports\n  HostName reports.example.org\n  User analyst\n  IdentityFile ~/.ssh/old\n  IdentityFile ~/.ssh/second\n',
    draft: session.draft,
};
const file = '~/.ssh/clients/work.conf';
const preview: HostPreview = {
    id: 'first',
    file,
    line: 8,
    earlier: ['~/.ssh/config:2'],
    diff: [
        { kind: 'remove', line: 8, text: 'Host reports' },
        { kind: 'add', line: 8, text: 'Host reports-new' },
    ],
};
const reloaded: HostReport = {
    status: 'ready',
    revision: 'updated',
    createReason: null,
    diagnostics: [],
    blocks: [
        {
            kind: 'host',
            aliases: ['reports'],
            file,
            line: 8,
            conditions: [],
            readOnly: null,
            settings: [{ file, line: 9, name: 'HostName', value: 'other.example.org' }],
        },
    ],
};

function openEditor(initial = session) {
    const onCancel = vi.fn();
    const onSaved = vi.fn<(result: SaveResult) => void>();
    render(
        <Providers>
            <HostEditor session={initial} onCancel={onCancel} onSaved={onSaved} />
        </Providers>,
    );
    return { user: userEvent.setup(), onCancel, onSaved };
}

const button = (name: string) => screen.getByRole('button', { name });
const previewRequest = (command: string) => (command === 'read_host_block' ? original : preview);

afterEach(() => {
    cleanup();
    clearMocks();
});

it('reviews a deletion before saving and cancels without writing', async () => {
    const invoke = vi.fn(() => preview);
    mockIPC(invoke);
    const { user, onCancel } = openEditor({ ...session, delete: true });

    expect(await screen.findByRole('dialog')).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('preview_delete_host', {
        session: { revision: 'original', row: 0 },
    });
    expect(screen.getByText(/Key files stay on disk/)).toBeDefined();
    await user.click(button('Cancel'));
    expect(onCancel).toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalledWith('save_host', expect.anything());
});

it('never offers a normal edit when preparing a deletion fails', async () => {
    const invoke = vi.fn().mockRejectedValue('failed');
    mockIPC(invoke);
    const { user, onCancel } = openEditor({ ...session, delete: true });
    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Preview changes' })).toBeNull();
    await user.click(button('Cancel'));
    expect(onCancel).toHaveBeenCalled();
    expect(invoke).toHaveBeenCalledTimes(1);
});
it('saves a deletion only after approval of its preview', async () => {
    const result: SaveResult = {
        backup: '~/.sshoji/backups/config',
        version: 1,
        workspacePending: false,
        report: reloaded,
    };
    const invoke = vi.fn((command: string) => (command === 'save_host' ? result : preview));
    mockIPC(invoke);
    const { user, onSaved } = openEditor({ ...session, delete: true });

    const confirm = await screen.findByRole('button', { name: 'Delete host' });
    await user.keyboard('{Control>}s{/Control}');
    expect(invoke).not.toHaveBeenCalledWith('save_host', expect.anything());
    await user.click(confirm);
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(result));
    expect(invoke).toHaveBeenCalledWith('save_host', { id: preview.id });
});

it('keeps the displayed delete approval valid when the editor mounts in Strict Mode', async () => {
    const onSaved = vi.fn();
    let pending = 0;

    mockIPC((command, args) => {
        if (command === 'preview_delete_host') return { ...preview, id: String(++pending) };
        if (command === 'save_host' && args && 'id' in args && args.id === String(pending)) return { report: reloaded };

        return Promise.reject('stale');
    });

    render(
        <StrictMode>
            <Providers>
                <HostEditor session={{ ...session, delete: true }} onCancel={vi.fn()} onSaved={onSaved} />
            </Providers>
        </StrictMode>,
    );

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Delete host' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(pending).toBe(1);
});

it('closes a stale deletion with a refresh instead of reapplying it to changed files', async () => {
    const invoke = vi.fn((command: string) => (command === 'save_host' ? Promise.reject('stale') : preview));
    mockIPC(invoke);
    const { user, onCancel, onSaved } = openEditor({ ...session, delete: true });

    await user.click(await screen.findByRole('button', { name: 'Delete host' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/changed/);
    expect(screen.queryByText('Reload and keep draft')).toBeNull();
    await user.click(button('Cancel'));

    expect(onSaved).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledWith(true);
    expect(invoke).toHaveBeenCalledTimes(2);
});

it('shows field errors together and keeps invalid values out of the preview', async () => {
    const invoke = vi.fn(() => preview);
    mockIPC(invoke);
    const { user } = openEditor({
        revision: 'empty',
        row: null,
        draft: { alias: '', destination: '', user: '', port: '', identities: [] },
    });
    await user.type(screen.getByLabelText('Alias'), 'bad host');
    await user.tab();
    expect(await screen.findByText(/Enter a single host alias/)).toBeDefined();
    await user.type(screen.getByLabelText('Port'), '65536');
    await user.click(button('Add identity file'));
    await user.click(button('Preview changes'));
    expect(await screen.findByText(/Enter a hostname or IP address/)).toBeDefined();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Alias')));
    expect(screen.getByText(/1 and 65535/)).toBeDefined();
    expect(screen.getByText(/Enter a file path/)).toBeDefined();
    expect(invoke).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Alias'));
    await user.type(screen.getByLabelText('Alias'), 'reports-new');
    await user.type(screen.getByLabelText('Destination'), 'reports.example.org');
    await user.clear(screen.getByLabelText('Port'));
    await user.type(screen.getByLabelText('Port'), '65535');
    await user.click(button('Remove identity file 1'));
    await user.click(button('Preview changes'));
    expect(await screen.findByRole('button', { name: 'Save changes' })).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('preview_host_block', {
        session: {
            revision: 'empty',
            row: null,
            draft: {
                alias: 'reports-new',
                destination: 'reports.example.org',
                user: '',
                port: '65535',
                identities: [],
            },
        },
    });
});

it('keeps edits made while reading the source and never overlays the read on a later preview', async () => {
    const pending: { resolve?: (block: BlockView) => void } = {};
    const invoke = vi.fn((command: string) => {
        if (command !== 'read_host_block') return preview;

        return new Promise<BlockView>((resolve) => {
            pending.resolve = resolve;
        });
    });
    mockIPC(invoke);

    const { user } = openEditor();
    await user.type(screen.getByLabelText('User'), '2');
    pending.resolve?.({ ...original, text: original.text + '  ServerAliveInterval 60\n' });
    await screen.findByText('ServerAliveInterval');
    expect(screen.getByDisplayValue('analyst2')).toBeDefined();
    await user.click(button('Preview changes'));
    expect(invoke).toHaveBeenLastCalledWith('preview_host_block', {
        session: { ...session, draft: { ...session.draft, user: 'analyst2' } },
    });
});

it('shows extra settings in source order and keeps the common draft intact when the sheet is cancelled', async () => {
    const text =
        original.text + '  User fallback\n  LocalForward 80 localhost:8080 # private\n  VendorOption "a # b"\n';
    const edited = text.replace('analyst', 'analyst2');
    const invoke = vi
        .fn(previewRequest)
        .mockReturnValueOnce({ text, draft: session.draft })
        .mockReturnValueOnce({ text: edited, draft: { ...session.draft, user: 'analyst2' } });
    mockIPC(invoke);

    const { user } = openEditor();
    const extra = await screen.findByRole('region', { name: 'Additional directives' });
    expect(extra.textContent).toMatch(/User.*LocalForward.*VendorOption/);
    expect(screen.getByLabelText('User 2')).toBe(screen.getByDisplayValue('fallback'));
    expect(screen.getByLabelText('LocalForward')).toBe(screen.getByDisplayValue('80 localhost:8080'));
    expect(screen.getByLabelText('VendorOption')).toBe(screen.getByDisplayValue('"a # b"'));
    expect(extra.textContent).not.toMatch(/analyst|reports\.example\.org|IdentityFile|private/);
    await user.type(screen.getByLabelText('User'), '2');
    await user.click(button('All directives'));
    expect(await screen.findByRole('dialog')).toBeDefined();
    expect(invoke).toHaveBeenLastCalledWith('read_host_block', {
        session: { ...session, draft: { ...session.draft, user: 'analyst2' } },
    });
    expect(screen.queryByRole('button', { name: 'Preview changes' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Alias' })).toBeNull();
    await user.click(screen.getByRole('tab', { name: 'Block text' }));
    expect(screen.getByLabelText('Host block')).toBe(screen.getByDisplayValue(/User analyst2/));
    await user.type(screen.getByLabelText('Host block'), '  ConnectTimeout 30');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(button('All directives')));
    expect(screen.getByLabelText('User')).toBe(screen.getByDisplayValue('analyst2'));
    expect(extra.textContent).not.toContain('ConnectTimeout');
    await user.click(button('Preview changes'));
    expect(invoke).toHaveBeenLastCalledWith('preview_host_block', {
        session: { ...session, draft: { ...session.draft, user: 'analyst2' } },
    });
});

it('keeps the original target and identity order across review and cancels without saving', async () => {
    const invoke = vi.fn(previewRequest);
    mockIPC(invoke);
    const { user, onCancel, onSaved } = openEditor();
    await user.type(screen.getByLabelText('Alias'), '-new');
    await user.click(button('Remove identity file 1'));
    await user.click(button('Add identity file'));
    await user.type(screen.getByLabelText('Identity file 2'), '~/Work Keys/reports.pem');
    await user.click(button('Preview changes'));
    expect(await screen.findByText(`${file}:8`)).toBeDefined();
    expect(screen.getByText('Host reports')).toBeDefined();
    expect(screen.getByText('Host reports-new')).toBeDefined();
    expect(screen.getByText('~/.ssh/config:2')).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('preview_host_block', {
        session: {
            ...session,
            draft: { ...session.draft, alias: 'reports-new', identities: ['~/.ssh/second', '~/Work Keys/reports.pem'] },
        },
    });
    const review = screen.getByRole('dialog', { name: 'Review changes' });
    expect(review.contains(button('Save changes'))).toBe(true);
    const login = screen.getByDisplayValue('analyst');
    expect(login.closest('[inert]')).not.toBeNull();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText('User')).toBe(login);
    expect(screen.getByDisplayValue('reports-new')).toBeDefined();
    expect(screen.getByDisplayValue('~/Work Keys/reports.pem')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    await user.click(button('Preview changes'));
    await screen.findByRole('button', { name: 'Save changes' });
    await user.click(button('Back to edit'));
    await user.click(button('Cancel'));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(invoke.mock.calls.map(([command]) => command)).toEqual([
        'read_host_block',
        'preview_host_block',
        'preview_host_block',
    ]);
    expect(onSaved).not.toHaveBeenCalled();
});

it('previews identities in the chosen order without moving the wrong entry at either end', async () => {
    const invoke = vi.fn(previewRequest);
    mockIPC(invoke);
    const { user } = openEditor();
    await user.click(button('Move identity file 1 up'));
    await user.click(button('Move identity file 2 down'));
    await user.click(button('Move identity file 2 up'));
    expect(screen.getByLabelText('Identity file 1')).toBe(screen.getByDisplayValue('~/.ssh/second'));
    await user.click(button('Add identity file'));
    await user.type(screen.getByLabelText('Identity file 3'), '~/Work Keys/reports.pem');
    await user.click(button('Move identity file 2 down'));
    await user.click(button('Preview changes'));
    await screen.findByRole('button', { name: 'Save changes' });
    expect(invoke).toHaveBeenCalledWith('preview_host_block', {
        session: {
            ...session,
            draft: { ...session.draft, identities: ['~/.ssh/second', '~/Work Keys/reports.pem', '~/.ssh/old'] },
        },
    });
});

it('retains a stale draft, requires a new review and saves only the newly approved diff', async () => {
    const saved: SaveResult = {
        version: 1,
        workspacePending: false,
        backup: '~/.ssh/backup',
        report: { ...reloaded, revision: 'committed' },
    };
    const invoke = vi.fn((command: string) => {
        if (command === 'read_hosts') return reloaded;
        if (command === 'read_host_block') return original;
        if (command === 'preview_host_block') return preview;
        return Promise.reject('stale');
    });
    mockIPC(invoke);
    const { user, onSaved } = openEditor();
    await user.type(screen.getByLabelText('Alias'), '-new');
    await user.click(button('Preview changes'));
    await user.click(await screen.findByRole('button', { name: 'Save changes' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/changed/);
    expect(invoke).toHaveBeenCalledWith('save_host', { id: 'first' });
    expect(onSaved).not.toHaveBeenCalled();
    await user.click(button('Reload and keep draft'));
    expect(await screen.findByRole('button', { name: 'Preview changes' })).toBeDefined();
    expect(screen.getByDisplayValue('reports-new')).toBeDefined();
    expect(screen.getByDisplayValue('reports.example.org')).toBeDefined();
    expect(screen.getByDisplayValue('~/.ssh/second')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    const retry = vi.fn((command: string) => (command === 'preview_host_block' ? { ...preview, id: 'second' } : saved));
    mockIPC(retry);
    await user.click(button('Preview changes'));
    const save = await screen.findByRole('button', { name: 'Save changes' });
    expect(retry).toHaveBeenCalledWith('preview_host_block', {
        session: { ...session, revision: 'updated', draft: { ...session.draft, alias: 'reports-new' } },
    });
    expect(onSaved).not.toHaveBeenCalled();
    await user.click(save);
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(retry).toHaveBeenLastCalledWith('save_host', { id: 'second' });
    expect(onSaved).toHaveBeenCalledOnce();
});

it('allows an unrelated change without reformatting existing SSH values', async () => {
    const invoke = vi.fn(previewRequest);
    mockIPC(invoke);
    const draft = { ...session.draft, destination: '%h.example.org', port: 'ssh' };
    const { user } = openEditor({ ...session, draft });
    await user.type(screen.getByLabelText('User'), '2');
    await user.click(button('Preview changes'));
    await screen.findByRole('button', { name: 'Save changes' });
    expect(invoke).toHaveBeenCalledWith('preview_host_block', {
        session: { ...session, draft: { ...draft, user: 'analyst2' } },
    });
});

it('honors a sheet edit that restores the original source after an inline edit', async () => {
    const text = original.text + '  IdentitiesOnly yes\n';
    const inline = text.replace('yes', 'no');
    const invoke = vi
        .fn(previewRequest)
        .mockReturnValueOnce({ ...original, text })
        .mockReturnValueOnce({ ...original, text: inline })
        .mockReturnValueOnce({ ...original, text });
    mockIPC(invoke);
    const { user } = openEditor();
    await user.click(await screen.findByRole('switch', { name: 'IdentitiesOnly', checked: true }));
    await user.click(button('All directives'));
    await screen.findByRole('dialog');
    expect(invoke).toHaveBeenLastCalledWith('read_host_block', { session: { ...session, text: inline } });
    await user.click(screen.getByRole('switch', { name: 'IdentitiesOnly', checked: false }));
    await user.click(button('Apply changes'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('switch', { name: 'IdentitiesOnly', checked: true })).toBeDefined();
    await user.type(screen.getByLabelText('User'), '2');
    await user.click(button('Preview changes'));
    await screen.findByRole('button', { name: 'Save changes' });
    expect(invoke).toHaveBeenLastCalledWith('preview_host_block', {
        session: { ...session, text, draft: { ...session.draft, user: 'analyst2' } },
    });
});

it('keeps duration expressions editable and restores focus to reload after a rejected sheet edit', async () => {
    const text = original.text + '  ConnectTimeout 2m\n';
    const edited = text.replace('2m', '10m');
    const invoke = vi
        .fn(previewRequest)
        .mockReturnValueOnce({ ...original, text })
        .mockReturnValueOnce({ ...original, text: edited })
        .mockImplementationOnce(() => {
            throw 'stale';
        });
    mockIPC(invoke);
    const { user } = openEditor();
    const timeout = await screen.findByRole('textbox', { name: 'ConnectTimeout' });
    await user.clear(timeout);
    await user.type(timeout, '10m');
    await user.click(button('All directives'));
    await screen.findByRole('dialog');
    expect(invoke).toHaveBeenLastCalledWith('read_host_block', { session: { ...session, text: edited } });
    await user.click(button('Apply changes'));
    await screen.findByRole('alert');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(document.activeElement).toBe(button('Reload and keep draft')));
    expect(screen.getByDisplayValue('10m')).toBeDefined();
});

it('keeps modal edits through a stale revision and validates against the reloaded row', async () => {
    const text = 'Host reports\n    ServerAliveInterval 30\n';
    const requests: unknown[] = [];
    mockIPC((command, args) => {
        if (command === 'read_hosts') return reloaded;
        if (command !== 'read_host_block') throw new Error('Unexpected save');
        requests.push(args);
        if (requests.length === 3) return Promise.reject('stale');

        return { text: requests.length === 4 ? text.replace('30', '45') : text, draft: session.draft };
    });
    const { user } = openEditor();
    await user.click(button('All directives'));
    const field = await screen.findByRole('spinbutton', { name: 'ServerAliveInterval' });
    await user.clear(field);
    await user.type(field, '45');
    await user.click(button('Apply changes'));
    await user.click(await screen.findByRole('button', { name: 'Reload and keep draft' }));
    expect(await screen.findByDisplayValue('45')).toBeDefined();
    await user.click(await screen.findByRole('button', { name: 'Apply changes' }));
    await screen.findByText(/Block changes are in your draft/);
    await waitFor(() => expect(document.activeElement).toBe(button('All directives')));
    expect(screen.getByLabelText('ServerAliveInterval')).toBe(screen.getByDisplayValue('45'));
    expect(requests).toContainEqual({ session: { revision: 'updated', row: 0, text: text.replace('30', '45') } });
});

it('keeps a rejected rename editable without offering to save it', async () => {
    mockIPC((command) => (command === 'read_host_block' ? original : Promise.reject('collision')));
    const { user, onSaved } = openEditor();
    await user.type(screen.getByLabelText('Alias'), '-new');
    await user.click(button('Preview changes'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/already in use/);
    expect(screen.getByDisplayValue('reports-new')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();
});
