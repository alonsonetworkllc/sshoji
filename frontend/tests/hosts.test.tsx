import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import { HostList } from '@/app/hosts/list/template';
import type { HostReport } from '@/app/hosts/types';
import { Providers } from '@/core/providers';

const file = '~/.ssh/clients/work.conf';
const report: HostReport = {
    status: 'ready',
    revision: 'before',
    createReason: 'incomplete',
    blocks: [
        { kind: 'host', file, line: 1, aliases: ['other'], conditions: [], settings: [], readOnly: 'incomplete' },
        {
            kind: 'host',
            readOnly: 'incomplete',
            file,
            line: 8,
            aliases: ['reports', 'finance'],
            conditions: [],
            settings: [
                { file, line: 9, name: 'HostName', value: 'server.example.org' },
                { file, line: 10, name: 'User', value: 'analyst' },
                { file, line: 11, name: 'IdentityFile', value: '~/Work Keys/aws.pem' },
                { file, line: 12, name: 'IdentityFile', value: '~/.ssh/fallback' },
            ],
        },
    ],
    diagnostics: [{ file, line: 13, code: 'outside' }],
};

const emptyWorkspace = { machines: [], groups: [] };

it('filters by individual alias membership without changing the shared edit target', async () => {
    const base = { file, attached: true, icon: '', annotations: [], description: '', groups: [] };
    mockIPC((command) =>
        command === 'read_hosts'
            ? {
                  ...report,
                  diagnostics: [],
                  createReason: null,
                  blocks: report.blocks.map((block) => ({ ...block, readOnly: null })),
              }
            : {
                  groups: [{ id: 'g', name: 'Production' }],
                  machines: [
                      { ...base, alias: 'other', id: 'a' },
                      { ...base, alias: 'reports', id: 'b', groups: ['g'], description: 'Metrics' },
                      { ...base, alias: 'finance', id: 'c' },
                  ],
              },
    );
    const user = openHosts();
    const filter = await screen.findByLabelText('Filter by group');
    for (const term of ['Production', 'metrics']) {
        const field = screen.getByRole('searchbox');
        await user.type(field, term);
        expect(screen.getByText('reports')).toBeDefined();
        expect(screen.queryByText('other')).toBeNull();
        await user.clear(field);
    }
    await user.selectOptions(filter, 'g');
    expect(screen.queryByText('other')).toBeNull();
    expect(screen.getByText('Metrics')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Organize finance' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit reports finance' })).toBeDefined();
    const search = screen.getByRole('searchbox');
    await user.type(search, 'finance');
    expect(screen.getByText('No matching blocks')).toBeDefined();
    await user.clear(search);
    await user.selectOptions(filter, 'ungrouped');
    expect(screen.getByText('other')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Organize finance' })).toBeDefined();
    expect(screen.queryByText('Metrics')).toBeNull();
    await user.type(search, 'Production');
    expect(screen.getByText('No matching blocks')).toBeDefined();
});

it('keeps SSH hosts visible when workspace storage fails', async () => {
    mockIPC((command) => (command === 'read_hosts' ? { ...report, diagnostics: [] } : Promise.reject('unavailable')));
    openHosts();
    expect(await screen.findByText(/Organization unavailable/)).toBeDefined();
    expect(screen.getByText('finance')).toBeDefined();
});

function openHosts() {
    render(
        <Providers>
            <HostList />
        </Providers>,
    );
    return userEvent.setup();
}

afterEach(() => {
    cleanup();
    clearMocks();
});

it('searches every alias, destination, login and key without losing provenance or hiding skipped includes', async () => {
    mockIPC(() => report);
    const user = openHosts();
    const search = await screen.findByLabelText('Search hosts');
    for (const query of ['FINANCE', 'server.example', 'analyst', 'Work Keys', 'fallback', '~/.ssh/']) {
        await user.clear(search);
        await user.type(search, query);
        const table = screen.getByRole('table').textContent;
        expect(table).toContain('reports');
        expect(table).not.toContain('other');
        expect(table).toContain(`${file}:8`);
        expect(table).toMatch(/aws\.pem.*fallback/);
    }
    await user.clear(search);
    await user.type(search, 'host');
    expect(screen.getByText('No matching blocks')).toBeDefined();
    expect(screen.getByText(`${file}:13`)).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(document.activeElement).toBe(search);
    expect(screen.getByRole('table').textContent).toMatch(/other.*reports/);
});

it('distinguishes missing, inaccessible, empty and malformed configs and reloads after repair', async () => {
    let current: HostReport = {
        status: 'missing',
        revision: 'missing',
        createReason: null,
        blocks: [],
        diagnostics: [],
    };
    mockIPC((command) => (command === 'read_workspace' ? emptyWorkspace : current));
    const user = openHosts();
    expect(await screen.findByText('No SSH config found')).toBeDefined();
    const reload = screen.getByRole('button', { name: 'Reload' });
    current = { ...current, status: 'unreadable' };
    await user.click(reload);
    expect(await screen.findByText('Cannot read the SSH config')).toBeDefined();
    current = { ...current, status: 'empty' };
    await user.click(reload);
    expect(await screen.findByText('No settings in this config')).toBeDefined();
    current = { ...current, status: 'ready' };
    await user.click(reload);
    expect(await screen.findByText('No host settings to display')).toBeDefined();
    current = { ...current, status: 'malformed' };
    await user.click(reload);
    expect(await screen.findByText('Invalid SSH configuration')).toBeDefined();
    current = report;
    await user.click(reload);
    expect((await screen.findByRole('table')).textContent).toContain('reports');
    expect(screen.queryByText('Invalid SSH configuration')).toBeNull();
});

it('explains why hosts cannot be edited when the read is incomplete', async () => {
    mockIPC(() => report);
    openHosts();
    await screen.findByRole('table');
    expect(screen.getAllByText(/Resolve configuration issues/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'New host' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Edit / })).toBeNull();
});

it('edits the selected wildcard row and carries a full block through review without requiring HostName', async () => {
    const wildcard = { ...report.blocks[0], aliases: ['*'], readOnly: null };
    const edited = 'Host *\n  ServerAliveInterval 60\n  User alice\n';
    const draft = { alias: '*', user: 'alice', destination: '', port: '', identities: [] };
    const requests: unknown[] = [];
    mockIPC((command, args) => {
        if (command === 'read_hosts')
            return { ...report, createReason: null, diagnostics: [], blocks: [report.blocks[0], wildcard] };
        if (command === 'read_workspace') return emptyWorkspace;
        requests.push(args);
        if (command === 'read_host_block')
            return { draft, text: requests.length === 1 ? edited.replace('60', '30') : edited };
        if (command === 'preview_host_block')
            return {
                id: 'review',
                file,
                line: 1,
                earlier: [],
                diff: [{ kind: 'add', line: 2, text: '  ServerAliveInterval 60' }],
            };
        throw new Error('Unexpected write');
    });
    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'Edit *' }));
    expect(screen.getByText(/matches every host/)).toBeDefined();
    await user.type(screen.getByLabelText('User'), 'alice');
    await user.click(screen.getByRole('button', { name: 'All directives' }));
    const interval = await screen.findByDisplayValue('30');
    await user.clear(interval);
    await user.type(interval, '60');
    await user.click(screen.getByRole('button', { name: 'Apply changes' }));
    await user.click(await screen.findByRole('button', { name: 'Preview changes' }));
    expect(await screen.findByText(/ServerAliveInterval 60/)).toBeDefined();
    expect(requests).toEqual([
        { session: { revision: 'before', row: 1, draft } },
        { session: { revision: 'before', row: 1, text: edited } },
        { session: { revision: 'before', row: 1, text: edited, draft } },
    ]);
    await user.click(screen.getByRole('button', { name: 'Back to edit' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('table')).toBeDefined();
});
it('opens the selected source block and cancels without changing the file', async () => {
    const commands: string[] = [];
    mockIPC((command) => {
        if (command === 'read_workspace') return emptyWorkspace;
        commands.push(command);
        return {
            ...report,
            diagnostics: [],
            createReason: null,
            blocks: [{ ...report.blocks[1], aliases: ['reports'], readOnly: null }],
        };
    });
    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'Edit reports' }));
    expect(screen.getByDisplayValue('server.example.org')).toBeDefined();
    expect(screen.getByDisplayValue('~/Work Keys/aws.pem')).toBeDefined();
    expect(screen.getByDisplayValue('~/.ssh/fallback')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('table').textContent).toContain('reports');
    expect(commands).toEqual(['read_hosts']);
});

it.each([true, false])(
    'returns to current declarations after a conflict (alias still present: %s)',
    async (present) => {
        const original = { ...report.blocks[1], aliases: ['reports'], readOnly: null };
        const initial = { ...report, diagnostics: [], createReason: null, blocks: [original] };
        let current = initial;
        mockIPC((command) => (command === 'read_hosts' ? current : Promise.reject('stale')));
        const user = openHosts();
        await user.click(await screen.findByRole('button', { name: 'Edit reports' }));
        await user.type(screen.getByLabelText('Alias'), '-new');
        current = {
            ...initial,
            revision: 'external',
            blocks: [
                {
                    ...original,
                    aliases: [present ? 'reports' : 'renamed'],
                    settings: [{ ...original.settings[0], value: 'external.example.org' }],
                },
            ],
        };
        await user.click(screen.getByRole('button', { name: 'Preview changes' }));
        await user.click(await screen.findByRole('button', { name: 'Reload and keep draft' }));
        if (present) await screen.findByRole('button', { name: 'Preview changes' });
        else await screen.findByText(/no longer available for editing/);
        expect(screen.getByDisplayValue('reports-new')).toBeDefined();
        await user.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(await screen.findByText('external.example.org')).toBeDefined();
        expect(screen.queryByText('server.example.org')).toBeNull();
    },
);

it('creates the first config only after reviewing and approving a preview', async () => {
    const calls: string[] = [];
    mockIPC((command, args) => {
        if (command === 'read_workspace') return emptyWorkspace;
        calls.push(command);
        if (command === 'read_hosts') {
            return { status: 'missing', revision: 'missing', createReason: null, blocks: [], diagnostics: [] };
        }
        if (command === 'preview_host_block') {
            expect(args).toMatchObject({
                session: { row: null, revision: 'missing', draft: { alias: 'newbox', destination: 'internal.net' } },
            });
            return {
                id: 'p1',
                file: '~/.ssh/config',
                line: 1,
                earlier: [],
                diff: [{ kind: 'add', line: 1, text: 'Host newbox' }],
            };
        }
        expect(args).toEqual({ id: 'p1' });
        return {
            backup: null,
            report: {
                ...report,
                diagnostics: [],
                createReason: null,
                blocks: [{ ...report.blocks[0], aliases: ['newbox'], readOnly: null }],
            },
        };
    });
    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'New host' }));
    await user.type(screen.getByLabelText('Alias'), 'newbox');
    await user.type(screen.getByLabelText('Destination'), 'internal.net');
    await user.click(screen.getByRole('button', { name: 'Preview changes' }));
    const save = await screen.findByRole('button', { name: 'Save changes' });
    expect(calls).toEqual(['read_hosts', 'preview_host_block']);
    await user.click(save);
    expect((await screen.findByRole('table')).textContent).toContain('newbox');
    expect(calls).toEqual(['read_hosts', 'preview_host_block', 'save_host']);
});

it('offers native recovery guidance without asking desktop users to open the app', async () => {
    mockIPC(() => Promise.reject('homeUnavailable'));
    const user = openHosts();
    expect(await screen.findByText('Cannot locate your home folder')).toBeDefined();
    mockIPC(() => Promise.reject('readFailed'));
    await user.click(screen.getByRole('button', { name: 'Reload' }));
    expect(await screen.findByText('The SSH reader stopped unexpectedly')).toBeDefined();
    expect(screen.queryByText(/Open SSHUI/)).toBeNull();
});

it('keeps valid rows when some lines are malformed and never shows a raw IPC error', async () => {
    mockIPC(() => ({ ...report, status: 'malformed' }));
    const user = openHosts();
    expect(await screen.findByText('Invalid SSH configuration')).toBeDefined();
    expect(screen.getByRole('table').textContent).toContain('reports');
    mockIPC(() => Promise.reject(new Error('sensitive error details')));
    await user.click(screen.getByRole('button', { name: 'Reload' }));
    expect(await screen.findByText('Could not load hosts')).toBeDefined();
    expect(screen.queryByText(/sensitive error details/)).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
});
