import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { HostEditor } from '@/app/hosts/edit/template';
import type { EditorSession, HostPreview, HostReport, SaveResult } from '@/app/hosts/types';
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

afterEach(() => {
    cleanup();
    clearMocks();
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

it('keeps the original target and identity order across review and cancels without saving', async () => {
    const invoke = vi.fn(() => preview);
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
    await user.click(button('Back to edit'));
    expect(screen.getByDisplayValue('reports-new')).toBeDefined();
    expect(screen.getByDisplayValue('~/Work Keys/reports.pem')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    await user.click(button('Preview changes'));
    await screen.findByRole('button', { name: 'Save changes' });
    await user.click(button('Cancel'));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(invoke.mock.calls).toHaveLength(2);
    expect(onSaved).not.toHaveBeenCalled();
});

it('previews identities in the chosen order without moving the wrong entry at either end', async () => {
    const invoke = vi.fn(() => preview);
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
        workspacePending: false,
        backup: '~/.ssh/backup',
        report: { ...reloaded, revision: 'committed' },
    };
    const invoke = vi.fn((command: string) => {
        if (command === 'read_hosts') return reloaded;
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
    const invoke = vi.fn(() => preview);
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

it('keeps modal edits through a stale revision and validates against the reloaded row', async () => {
    const text = 'Host reports\n    ServerAliveInterval 30\n';
    const requests: unknown[] = [];
    mockIPC((command, args) => {
        if (command === 'read_hosts') return reloaded;
        if (command !== 'read_host_block') throw new Error('Unexpected save');
        requests.push(args);
        if (requests.length === 2) return Promise.reject('stale');
        return { text, draft: session.draft };
    });
    const { user } = openEditor();
    await user.click(button('All directives'));
    const field = await screen.findByDisplayValue('30');
    await user.clear(field);
    await user.type(field, '45');
    await user.click(button('Apply changes'));
    await user.click(await screen.findByRole('button', { name: 'Reload and keep draft' }));
    expect(await screen.findByDisplayValue('45')).toBeDefined();
    await user.click(await screen.findByRole('button', { name: 'Apply changes' }));
    await screen.findByText(/Block changes are in your draft/);
    expect(requests.at(-1)).toEqual({ session: { revision: 'updated', row: 0, text: text.replace('30', '45') } });
});

it('keeps a rejected rename editable without offering to save it', async () => {
    mockIPC(() => Promise.reject('collision'));
    const { user, onSaved } = openEditor();
    await user.type(screen.getByLabelText('Alias'), '-new');
    await user.click(button('Preview changes'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/already in use/);
    expect(screen.getByDisplayValue('reports-new')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();
});
