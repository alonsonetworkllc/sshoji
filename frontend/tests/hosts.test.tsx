import { clearMocks } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { HostList } from '@/app/hosts/list/template';
import { mockIPC, unused } from './ipc';
import { GroupFilters } from '@/app/hosts/list/components/group-filters';
import { useHostList } from '@/app/hosts/list/use-host-list';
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
    const base = { ...unused, file, attached: true, icon: '', annotations: [], description: '', groups: [] };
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
    const production = await screen.findByRole('button', { name: 'Production' });
    for (const term of ['Production', 'metrics']) {
        const field = screen.getByRole('searchbox');
        await user.type(field, term);
        expect(screen.getByRole('button', { name: 'reports finance' })).toBeDefined();
        expect(screen.queryByText('other')).toBeNull();
        await user.clear(field);
    }
    await user.click(production);
    expect(screen.queryByText('other')).toBeNull();
    expect(screen.getByLabelText('Description')).toBe(screen.getByDisplayValue('Metrics'));
    expect(screen.queryByRole('button', { name: /Organize/ })).toBeNull();
    expect(screen.getByText('reports finance')).toBeDefined();
    expect(screen.getByLabelText('User')).toBe(screen.getByDisplayValue('analyst'));
    const search = screen.getByRole('searchbox');
    await user.type(search, 'finance');
    expect(screen.getByText('No matching blocks')).toBeDefined();
    await user.clear(search);
    await user.click(screen.getByRole('button', { name: 'Ungrouped' }));
    await user.click(screen.getByRole('button', { name: 'other' }));
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'finance' }));
    expect(screen.getByLabelText('Description')).toBeDefined();
    expect(screen.queryByDisplayValue('Metrics')).toBeNull();
    await user.type(search, 'Production');
    expect(screen.getByText('No matching blocks')).toBeDefined();
});

it('edits local details in the host inspector without opening a page or saving the SSH block', async () => {
    const machine = {
        id: 'a',
        alias: 'other',
        file,
        attached: true,
        icon: '',
        annotations: [],
        ...unused,
        description: 'Initial',
        groups: [],
    };
    const writes: string[] = [];

    mockIPC((command, args) => {
        if (command === 'read_hosts')
            return {
                ...report,
                diagnostics: [],
                createReason: null,
                blocks: report.blocks.map((block) => ({ ...block, readOnly: null })),
            };
        if (command === 'read_workspace') return { machines: [machine], groups: [] };

        writes.push(command);
        expect(args).toEqual({ revision: 'before', id: 'a', description: 'Initial details', groups: [], icon: '' });

        return { machines: [{ ...machine, description: 'Initial details' }], groups: [] };
    });

    const user = openHosts();
    const description = await screen.findByLabelText('Description');

    expect(screen.queryByRole('button', { name: 'Save details' })).toBeNull();
    await user.type(description, ' discard');
    expect(screen.getByLabelText('User').matches(':disabled')).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByDisplayValue('Initial')).toBe(description);
    expect(writes).toEqual([]);

    await user.type(description, ' details');
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    await screen.findByText('Saved');
    expect(screen.getByDisplayValue('Initial details')).toBe(description);
    expect(screen.getByLabelText('User').matches(':disabled')).toBe(false);
    expect(writes).toEqual(['update_machine']);
    await user.type(screen.getByLabelText('User'), 'test');
    expect(description.matches(':disabled')).toBe(true);
});

it('keeps an unsaved annotation visible when saving details removes the current group and search match', async () => {
    const machine = {
        id: 'a',
        alias: 'other',
        file,
        attached: true,
        icon: '',
        annotations: [],
        ...unused,
        description: 'Metrics',
        groups: ['g'],
    };
    const groups = [{ id: 'g', name: 'Production' }];

    mockIPC((command) => {
        if (command === 'read_hosts') return { ...report, diagnostics: [], blocks: [report.blocks[0]] };
        if (command === 'read_workspace') return { machines: [machine], groups };
        if (command === 'update_machine') return { machines: [{ ...machine, description: '', groups: [] }], groups };

        throw Error(command);
    });

    const user = openHosts();

    await user.click(await screen.findByRole('button', { name: 'Production' }));
    await user.type(screen.getByRole('searchbox'), 'metrics');
    await user.type(screen.getByLabelText('New annotation'), 'Keep my note');
    await user.clear(screen.getByLabelText('Description'));
    await user.click(screen.getByRole('button', { name: 'Groups' }));
    await user.click(screen.getByRole('checkbox', { name: 'Production' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    await screen.findByText('Saved');
    expect(screen.getByDisplayValue('Keep my note')).toBe(screen.getByLabelText('New annotation'));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('No matching blocks')).toBeDefined();
});

it('clears the save confirmation by itself', () => {
    vi.useFakeTimers();

    try {
        mockIPC(() => new Promise(() => {}));
        const { result } = renderHook(useHostList, { wrapper: Providers });

        act(() =>
            result.current.saved({
                report,
                backup: '~/.sshoji/backups/work/1.conf',
                version: 1,
                workspacePending: true,
            }),
        );
        expect(result.current.notice?.backup).toBe('~/.sshoji/backups/work/1.conf');
        act(() => vi.advanceTimersByTime(10_000));
        expect(result.current.notice).toBeUndefined();
        expect(result.current.pending).toBe(true);
    } finally {
        vi.useRealTimers();
    }
});

it('keeps the group draft after a name conflict and closes only on a successful retry', async () => {
    mockIPC((command, args) => {
        if (command === 'read_hosts') return { ...report, diagnostics: [] };
        if (command === 'read_workspace') return emptyWorkspace;
        if (command === 'save_group') {
            if (args && 'name' in args && args.name === 'Taken') throw 'conflict';
            return { ...emptyWorkspace, groups: [{ id: 'g', name: 'Taken 2' }] };
        }
        throw new Error(command);
    });
    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'New group' }));
    await user.type(screen.getByLabelText('Group name'), 'Taken');
    await user.click(screen.getByLabelText('Purple'));
    await user.click(screen.getByText('Save group'));
    await screen.findAllByText(/already in use/);
    expect(screen.getByLabelText('Purple')).toHaveProperty('checked', true);
    await user.type(screen.getByDisplayValue('Taken'), ' 2');
    await user.click(screen.getByText('Save group'));
    await screen.findByRole('button', { name: 'Taken 2' });
    expect(screen.queryByRole('dialog')).toBeNull();
});

it('shows outside config changes by itself, but not over an open draft', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });

    const poll = () => act(() => vi.advanceTimersByTimeAsync(5000));

    const read = (revision: string, alias: string): HostReport => ({
        ...report,
        revision,
        createReason: null,
        diagnostics: [],
        blocks: [{ ...report.blocks[0], readOnly: null, aliases: [alias] }],
    });

    let current = read('one', 'first');

    try {
        mockIPC((command) => (command === 'read_workspace' ? emptyWorkspace : current));
        openHosts();
        await act(() => vi.advanceTimersByTimeAsync(0));
        expect(screen.getByRole('button', { name: 'first' })).toBeDefined();

        current = read('two', 'second');
        await poll();
        expect(screen.getByRole('button', { name: 'second' })).toBeDefined();
        expect(screen.queryByRole('button', { name: 'first' })).toBeNull();

        act(() => screen.getByRole('button', { name: 'New host' }).click());
        current = read('three', 'third');
        await poll();
        expect(screen.queryByRole('button', { name: 'third' })).toBeNull();
        expect(screen.getByLabelText('Alias')).toBeDefined();

        act(() => screen.getByRole('button', { name: 'Cancel' }).click());
        await poll();
        expect(screen.getByRole('button', { name: 'third' })).toBeDefined();
    } finally {
        vi.useRealTimers();
    }
});

it('keeps SSH hosts visible when workspace storage fails', async () => {
    mockIPC((command) => (command === 'read_hosts' ? { ...report, diagnostics: [] } : Promise.reject('unavailable')));
    openHosts();
    expect(await screen.findByText(/Organization unavailable/)).toBeDefined();
    expect(screen.getByRole('button', { name: 'reports finance' })).toBeDefined();
});

function HostBrowser() {
    const [group, setGroup] = useState('');
    const hosts = useHostList(false, group);
    return (
        <>
            <GroupFilters hosts={hosts} onSelect={setGroup} />
            <HostList hosts={hosts} />
        </>
    );
}

function openHosts() {
    render(
        <Providers>
            <HostBrowser />
        </Providers>,
    );
    return userEvent.setup();
}

afterEach(async () => {
    cleanup();
    // Listening stops asynchronously, and needs the mocks until then.
    await act(async () => {});
    clearMocks();
});

it('searches every alias, destination, login and key without losing provenance or hiding skipped includes', async () => {
    mockIPC(() => report);
    const user = openHosts();
    const search = await screen.findByRole('searchbox', { name: 'Search hosts' });
    for (const query of ['FINANCE', 'server.example', 'analyst', 'Work Keys', 'fallback', '~/.ssh/']) {
        await user.clear(search);
        await user.type(search, query);
        const table = screen.getByRole('table').textContent;
        expect(table).toContain('reports');
        expect(table).not.toContain('other');
        const inspector = screen.getByRole('region', { name: 'reports finance' });
        expect(inspector.textContent).toContain(`${file}:8`);
        expect(inspector.textContent).toMatch(/aws\.pem.*fallback/);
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
    const wildcard = {
        ...report.blocks[0],
        aliases: ['*'],
        readOnly: null,
        directives: [{ name: 'ServerAliveInterval', file, line: 2, value: '30' }],
    };
    const edited = 'Host *\n  ServerAliveInterval 60\n  User alice\n';
    const draft = { alias: '*', user: 'alice', destination: '', port: '', identities: [] };
    const requests: unknown[] = [];
    mockIPC((command, args) => {
        if (command === 'read_hosts')
            return { ...report, createReason: null, diagnostics: [], blocks: [report.blocks[0], wildcard] };
        if (command === 'read_workspace') return emptyWorkspace;
        requests.push(args);
        if (command === 'read_host_block') {
            if (requests.length === 1)
                return { draft: { ...draft, user: '' }, text: 'Host *\n  ServerAliveInterval 30\n' };
            return { draft, text: requests.length === 2 ? edited.replace('60', '30') : edited };
        }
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
    await user.click(await screen.findByRole('button', { name: 'All Hosts' }));
    await user.type(screen.getByLabelText('User'), 'alice');
    expect(screen.getByText(/matches every host/)).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'All directives' }));
    await screen.findByRole('dialog');
    const interval = screen.getByRole('spinbutton', { name: 'ServerAliveInterval' });
    await user.clear(interval);
    await user.type(interval, '60');
    await user.click(screen.getByRole('button', { name: 'Apply changes' }));
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/ServerAliveInterval 60/)).toBeDefined();
    expect(requests).toEqual([
        { session: { revision: 'before', row: 1 } },
        { session: { revision: 'before', row: 1, draft } },
        { session: { revision: 'before', row: 1, text: edited } },
        { session: { revision: 'before', row: 1, text: edited, draft } },
    ]);
    await user.click(screen.getByRole('button', { name: 'Back to edit' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('table')).toBeDefined();
});
it('edits a filtered host in its inspector and previews typed settings without losing the selection', async () => {
    const text =
        'Host reports\r\n  User analyst\r\n  IdentitiesOnly no # keep\r\n  ServerAliveInterval 30\r\n  ProxyJump bastion\r\n';
    const draft = { alias: 'reports', destination: '', port: '', user: 'analyst', identities: [] };
    const block = {
        ...report.blocks[1],
        aliases: ['reports'],
        readOnly: null,
        settings: [report.blocks[1].settings[1]],
        directives: [
            { name: 'IdentitiesOnly', value: 'no', file, line: 10 },
            { name: 'ServerAliveInterval', value: '30', file, line: 11 },
            { name: 'ProxyJump', value: null, file, line: 12 },
        ],
    };
    const previews: unknown[] = [];
    const tests: unknown[] = [];
    mockIPC((command, args) => {
        if (command === 'read_hosts')
            return { ...report, blocks: [report.blocks[0], block], diagnostics: [], createReason: null };
        if (command === 'test_host_draft') {
            tests.push(args);
            return 'success';
        }
        if (command === 'read_workspace') return emptyWorkspace;
        if (command === 'read_host_block') return { text, draft };
        if (command === 'preview_host_block') {
            previews.push(args);
            return { id: 'review', file, line: 8, earlier: [], diff: [] };
        }
        throw new Error('Unexpected write');
    });
    const user = openHosts();
    const search = await screen.findByRole('searchbox');
    await user.type(search, 'rep');
    const inspector = screen.getByRole('region', { name: 'reports' });
    expect(screen.queryByRole('button', { name: /^Edit / })).toBeNull();
    expect(inspector.contains(screen.getByLabelText('User'))).toBe(true);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(search.closest('[inert]')).toBeNull();
    await user.click(await screen.findByRole('switch', { name: 'IdentitiesOnly', checked: false }));
    expect(search.closest('[inert]')).not.toBeNull();
    const interval = screen.getByRole('spinbutton', { name: 'ServerAliveInterval' });
    await user.clear(interval);
    await user.type(interval, '45');
    await user.click(screen.getByRole('button', { name: 'Show ProxyJump' }));
    await user.type(screen.getByRole('textbox', { name: 'ProxyJump' }), '-2');
    await user.type(screen.getByLabelText('User'), '2');
    await user.click(screen.getByRole('button', { name: 'Test unsaved changes' }));
    await screen.findByText('Connected and authenticated.');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const review = await screen.findByRole('dialog', { name: 'Review changes' });
    expect(review.contains(screen.getByRole('button', { name: 'Save changes' }))).toBe(true);
    expect(inspector.isConnected).toBe(true);
    expect(screen.getByDisplayValue('analyst2').closest('[inert]')).not.toBeNull();
    expect(previews).toEqual([
        {
            session: {
                revision: 'before',
                row: 1,
                draft: { ...draft, user: 'analyst2' },
                text: text.replace('no #', 'yes #').replace('30', '45').replace('bastion', 'bastion-2'),
            },
        },
    ]);
    expect(tests).toEqual(previews);
    await user.click(screen.getByRole('button', { name: 'Back to edit' }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' })));
    expect(screen.getByRole('switch', { name: 'IdentitiesOnly', checked: true })).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByDisplayValue('rep')).toBe(search);
    expect(screen.getByRole('button', { name: 'reports', pressed: true })).toBe(document.activeElement);
    expect(screen.getByDisplayValue('analyst')).toBeDefined();
    expect(screen.getByRole('region', { name: 'reports' })).toBe(inspector);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
});

it('offers no draft test for a header shared by several hosts', async () => {
    mockIPC((command) =>
        command === 'read_hosts'
            ? { ...report, diagnostics: [], blocks: [{ ...report.blocks[1], readOnly: null }] }
            : emptyWorkspace,
    );
    const user = openHosts();
    await user.type(await screen.findByLabelText('User'), '2');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDefined();
    expect(screen.queryByRole('button', { name: /^Test/ })).toBeNull();
});

it('keeps the inspector clean after applying unchanged directives and masks unrelated commands after changes', async () => {
    const text = 'Host reports\n  Compression no\n  ProxyCommand private-argument\n';
    const draft = { alias: 'reports', user: '', destination: '', port: '', identities: [] };
    const block = {
        ...report.blocks[0],
        aliases: ['reports'],
        readOnly: null,
        directives: [
            { name: 'Compression', value: 'no', file, line: 2 },
            { name: 'ProxyCommand', value: null, file, line: 3 },
        ],
    };
    const reads: unknown[] = [];
    mockIPC((command, args) => {
        if (command === 'read_hosts') return { ...report, diagnostics: [], blocks: [block] };
        if (command === 'read_workspace') return emptyWorkspace;
        if (command === 'read_host_block') {
            reads.push(args);
            const session = args && 'session' in args ? args.session : undefined;
            const updated = session && typeof session === 'object' && 'text' in session && session.text;
            return { draft, text: updated || text };
        }
        throw new Error('Unexpected write');
    });
    const user = openHosts();
    const sheet = await screen.findByRole('button', { name: 'All directives' });
    expect(reads).toEqual([]);
    await user.click(sheet);
    await user.click(await screen.findByRole('button', { name: 'Apply changes' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    await user.click(sheet);
    await user.click(await screen.findByRole('switch', { name: 'Compression' }));
    await user.click(screen.getByRole('button', { name: 'Apply changes' }));
    await screen.findByRole('button', { name: 'Save' });
    expect(screen.queryByDisplayValue('private-argument')).toBeNull();
    expect(screen.getByRole('button', { name: 'Show ProxyCommand' })).toBeDefined();
    await user.click(screen.getByRole('switch', { name: 'Compression', checked: true }));
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.getByRole('searchbox').closest('[inert]')).toBeNull();
});

it.each(['inline', 'sheet'])(
    'unlocks the list after reverting a User change from %s through the sheet',
    async (origin) => {
        const block = {
            ...report.blocks[1],
            aliases: ['reports'],
            readOnly: null,
            settings: [report.blocks[1].settings[1]],
        };
        const text = 'Host reports\n  User analyst\n';
        const draft = { alias: 'reports', user: 'analyst', port: '', destination: '', identities: [] };
        mockIPC((command, args) => {
            if (command === 'read_hosts') return { ...report, diagnostics: [], blocks: [block] };
            if (command === 'read_workspace') return emptyWorkspace;
            if (command === 'read_host_block') {
                const changed = JSON.stringify(args).includes('analyst2');
                if (changed)
                    return { text: text.replace('analyst', 'analyst2'), draft: { ...draft, user: 'analyst2' } };

                return { text, draft };
            }
            throw new Error('Unexpected write');
        });
        const user = openHosts();
        const login = await screen.findByLabelText('User');
        if (origin === 'inline') await user.type(login, '2');

        await user.click(screen.getByRole('button', { name: 'All directives' }));
        await screen.findByRole('dialog');
        if (origin === 'sheet') {
            await user.click(screen.getByRole('tab', { name: 'Block text' }));
            const source = screen.getByLabelText('Host block');
            await user.clear(source);
            await user.type(source, 'Host reports{Enter}  User analyst2{Enter}');
        }

        await user.click(screen.getByRole('button', { name: 'Apply changes' }));
        await screen.findByRole('button', { name: 'Save' });
        await user.click(screen.getByDisplayValue('analyst2'));
        await user.keyboard('{End}{Backspace}');
        expect(screen.getByDisplayValue('analyst')).toBeDefined();
        expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
        expect(screen.getByRole('searchbox').closest('[inert]')).toBeNull();
    },
);

it('applies new directives to the inspector without writing or exposing existing commands', async () => {
    const block = {
        ...report.blocks[0],
        aliases: ['reports'],
        readOnly: null,
        directives: [
            { name: 'LocalCommand', file, line: 2, value: null },
            { name: 'HostKeyAlias', file, line: 3, value: null },
        ],
    };
    const original = 'Host reports\n  LocalCommand existing\n  HostKeyAlias jump\n';
    const draft = { alias: 'reports', user: '', port: '', destination: '', identities: [] };
    const reads: unknown[] = [];
    mockIPC((command, args) => {
        if (command === 'read_hosts') return { ...report, diagnostics: [], blocks: [block] };
        if (command === 'read_workspace') return emptyWorkspace;
        if (command !== 'read_host_block') throw new Error('Unexpected write');
        reads.push(args);
        const session = args && 'session' in args ? args.session : undefined;
        const text = session && typeof session === 'object' && 'text' in session && session.text;
        if (text) return { draft: { ...draft, port: '2222' }, text };

        return { draft, text: original };
    });
    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'All directives' }));
    await screen.findByRole('dialog');
    await user.type(screen.getByRole('spinbutton', { name: 'Port' }), '2222');
    await user.click(screen.getByRole('switch', { name: 'Compression' }));
    await user.type(screen.getByRole('textbox', { name: 'ProxyJump' }), 'jump');
    await user.click(screen.getByRole('button', { name: 'Apply changes' }));
    await screen.findByRole('button', { name: 'Save' });
    expect(screen.getByRole('spinbutton', { name: 'Port' })).toBe(screen.getByDisplayValue('2222'));
    expect(screen.getByRole('switch', { name: 'Compression', checked: true })).toBeDefined();
    expect(screen.getByRole('textbox', { name: 'ProxyJump' })).toBe(screen.getByDisplayValue('jump'));
    expect(screen.queryByDisplayValue('existing')).toBeNull();
    expect(reads.at(-1)).toEqual({
        session: { revision: 'before', row: 0, text: original + '  Port 2222\n  Compression yes\n  ProxyJump jump\n' },
    });
});

it('keeps a quote-only User edit in the draft and sends the exact text for review', async () => {
    const block = {
        ...report.blocks[1],
        aliases: ['reports'],
        readOnly: null,
        settings: [report.blocks[1].settings[1]],
    };
    const draft = { alias: 'reports', user: 'analyst', port: '', destination: '', identities: [] };
    const original = 'Host reports\n  User analyst\n';
    const quoted = 'Host reports\n  User "analyst"\n';
    const previews: unknown[] = [];
    mockIPC((command, args) => {
        if (command === 'read_hosts') return { ...report, diagnostics: [], blocks: [block] };
        if (command === 'read_workspace') return emptyWorkspace;
        if (command === 'read_host_block') {
            const session = args && 'session' in args ? args.session : undefined;
            const text = session && typeof session === 'object' && 'text' in session && session.text;
            return { draft, text: text || original };
        }
        if (command === 'preview_host_block') {
            previews.push(args);
            return { id: 'quotes', file, line: 8, earlier: [], diff: [] };
        }
        throw new Error('Unexpected write');
    });
    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'All directives' }));
    await user.click(await screen.findByRole('tab', { name: 'Block text' }));
    const source = screen.getByLabelText('Host block');
    await user.clear(source);
    await user.type(source, 'Host reports{Enter}  User "analyst"{Enter}');
    await user.click(screen.getByRole('button', { name: 'Apply changes' }));
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Save changes' });
    expect(previews).toEqual([{ session: { revision: 'before', row: 0, draft, text: quoted } }]);
});

it('does not replay a failed removal when opening the directives sheet', async () => {
    const block = {
        ...report.blocks[0],
        aliases: ['reports'],
        readOnly: null,
        directives: [{ name: 'Compression', value: 'no', file, line: 2 }],
    };
    let attempts = 0;
    mockIPC((command) => {
        if (command === 'read_hosts') return { ...report, diagnostics: [], blocks: [block] };
        if (command === 'read_workspace') return emptyWorkspace;
        if (command === 'read_host_block' && ++attempts === 1) throw 'failed';
        if (command === 'read_host_block') return { text: 'Host reports\n  Compression no\n' };
        throw new Error('Unexpected write');
    });
    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'Remove Compression' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'All directives' }));
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    await screen.findByRole('button', { name: 'Remove Compression' });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
});
it('retries a failed directive read without losing the first switch change', async () => {
    let attempts = 0;
    const block = {
        ...report.blocks[0],
        aliases: ['reports'],
        readOnly: null,
        directives: [{ name: 'Compression', value: 'no', file, line: 2 }],
    };
    mockIPC((command) => {
        if (command === 'read_hosts') return { ...report, diagnostics: [], blocks: [block] };
        if (command === 'read_workspace') return emptyWorkspace;
        if (command === 'read_host_block' && ++attempts === 1) throw 'failed';
        if (command === 'read_host_block') return { text: 'Host reports\n  Compression no\n' };
        throw new Error('Unexpected write');
    });
    const user = openHosts();
    await user.click(await screen.findByRole('switch', { name: 'Compression' }));
    await user.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(false));
    expect(screen.getByRole('switch', { name: 'Compression', checked: true })).toBeDefined();
    expect(attempts).toBe(2);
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
    const destination = await screen.findByLabelText('Destination');
    await user.click(destination);
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    await user.type(destination, '2');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDefined();
    await user.keyboard('{Backspace}');
    expect(document.activeElement).toBe(destination);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.getByDisplayValue('server.example.org')).toBeDefined();
    await user.type(screen.getByLabelText('Alias'), '-new');
    expect(screen.getByText('aws.pem')).toBeDefined();
    expect(screen.getByText('fallback')).toBeDefined();
    expect(screen.queryByDisplayValue('~/Work Keys/aws.pem')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('table').textContent).toContain('reports');
    expect(screen.getByDisplayValue('reports')).toBeDefined();
    expect(commands).toEqual(['read_hosts']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'reports' }));
    await user.keyboard('{Meta>}f{/Meta}');
    expect(document.activeElement).toBe(screen.getByRole('searchbox'));
});

it('keeps a filtered selection when a conflict moves the same host to another line', async () => {
    const block = { ...report.blocks[1], aliases: ['reports'], readOnly: null };
    const peer = { ...block, aliases: ['replica'], line: 1 };
    let current = { ...report, blocks: [peer, block] };
    mockIPC((command) => {
        if (command === 'read_hosts') return current;
        if (command === 'read_host_block') return { text: 'Host reports\n  User analyst\n' };
        return Promise.reject('stale');
    });
    const user = openHosts();
    await user.type(await screen.findByRole('searchbox'), 'rep');
    await user.click(screen.getByRole('button', { name: 'reports' }));
    await user.type(screen.getByLabelText('User'), '2');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Reload and keep draft' });
    current = { ...current, revision: 'new', blocks: [peer, { ...block, line: 12 }] };
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText(`${file}:12`)).toBeDefined();
    expect(screen.getByDisplayValue('rep')).toBe(screen.getByRole('searchbox'));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'reports', pressed: true }));
});

it.each([true, false])(
    'returns to current declarations after a conflict (alias still present: %s)',
    async (present) => {
        const original = { ...report.blocks[1], aliases: ['reports'], readOnly: null };
        const initial = { ...report, diagnostics: [], createReason: null, blocks: [original] };
        let current = initial;
        mockIPC((command) => {
            if (command === 'read_hosts') return current;
            if (command === 'read_host_block')
                return { text: `Host reports\n    HostName ${current.blocks[0].settings[0].value}\n` };
            return Promise.reject('stale');
        });
        const user = openHosts();
        await user.type(await screen.findByLabelText('Alias'), '-new');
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
        await user.click(screen.getByRole('button', { name: 'Save' }));
        await user.click(await screen.findByRole('button', { name: 'Reload and keep draft' }));
        if (present) await screen.findByRole('button', { name: 'Save' });
        else await screen.findByText(/no longer available for editing/);
        expect(screen.getByDisplayValue('reports-new')).toBeDefined();
        await user.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(await screen.findByDisplayValue('external.example.org')).toBeDefined();
        expect(screen.queryByDisplayValue('server.example.org')).toBeNull();
        expect(document.activeElement).toBe(screen.getByRole('button', { name: present ? 'reports' : 'renamed' }));
    },
);

it.each([
    ['the switch is changed', 1],
    ['Save is pressed', 2],
])('keeps a switch change when the file changed before %s', async (_, staleRead) => {
    const before = 'Host reports\n    Compression yes\n    ForwardAgent yes\n';
    const after = 'Host reports\n    # moved\n    ForwardAgent yes\n    Compression yes\n';
    const block = {
        ...report.blocks[1],
        aliases: ['reports'],
        readOnly: null,
        settings: [],
        directives: [
            { file, line: 9, name: 'Compression', value: 'yes' },
            { file, line: 10, name: 'ForwardAgent', value: 'yes' },
        ],
    };
    const initial = { ...report, diagnostics: [], createReason: null, blocks: [block] };
    let current = initial;
    let sent: unknown;
    mockIPC((command, args) => {
        if (command === 'read_hosts') return current;
        if (command === 'read_workspace') return emptyWorkspace;
        const session = args && 'session' in args ? args.session : undefined;
        const fresh = JSON.stringify(session).includes(`"revision":"${current.revision}"`);
        if (!fresh) return Promise.reject('stale');
        if (command === 'read_host_block') return { text: current === initial ? before : after };
        sent = session;
        return { id: 'p', file, line: 8, earlier: [], diff: [] };
    });
    const user = openHosts();
    const toggle = await screen.findByRole('switch', { name: 'Compression' });
    const change = () => {
        current = { ...initial, revision: 'external', blocks: [{ ...block, line: 12 }] };
    };
    if (staleRead === 1) change();
    await user.click(toggle);
    if (staleRead === 2) {
        await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', false));
        change();
        await user.click(screen.getByRole('button', { name: 'Save' }));
    }
    await user.click(await screen.findByRole('button', { name: 'Reload and keep draft' }));
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent).toBeDefined());
    expect(sent).toMatchObject({ revision: 'external', text: expect.stringContaining('Compression no') });
    expect(sent).toMatchObject({ text: expect.stringContaining('ForwardAgent yes') });
});

it('never puts an edit on a different repeated setting after a reload', async () => {
    const block = {
        ...report.blocks[1],
        aliases: ['reports'],
        readOnly: null,
        settings: [],
        directives: [
            { file, line: 9, name: 'ServerAliveInterval', value: '15' },
            { file, line: 10, name: 'ServerAliveInterval', value: '30' },
        ],
    };
    let current = { ...report, diagnostics: [], createReason: null, blocks: [block] };
    mockIPC((command, args) => {
        if (command === 'read_hosts') return current;
        if (command === 'read_workspace') return emptyWorkspace;
        if (JSON.stringify(args).includes('"revision":"external"'))
            return { text: 'Host reports\n    ServerAliveInterval 30\n    ServerAliveInterval 45\n' };
        return Promise.reject('stale');
    });
    const user = openHosts();
    const first = await screen.findByLabelText('ServerAliveInterval 1');
    const second = screen.getByLabelText('ServerAliveInterval 2');
    current = { ...current, revision: 'external' };
    await user.clear(first);
    await user.type(first, '20');
    await user.clear(second);
    await user.type(second, '40');
    await user.click(await screen.findByRole('button', { name: 'Reload and keep draft' }));
    expect(await screen.findByText(/changes to them were not kept: ServerAliveInterval 1/)).toBeDefined();
    expect(screen.getByLabelText('ServerAliveInterval 1')).toHaveProperty('value', '40');
    expect(screen.getByLabelText('ServerAliveInterval 2')).toHaveProperty('value', '45');
});

it.each(['Save', 'Save (failed read)', 'Apply changes'])(
    'keeps applied directives when %s finds a changed file',
    async (stage) => {
        let failing = stage === 'Save (failed read)';
        const text = 'Host reports\n    Compression yes\n';
        const block = {
            ...report.blocks[1],
            aliases: ['reports'],
            readOnly: null,
            settings: [],
            directives: [{ file, line: 9, name: 'Compression', value: 'yes' }],
        };
        let current = { ...report, diagnostics: [], createReason: null, blocks: [block] };
        let sent: unknown;
        mockIPC((command, args) => {
            if (command === 'read_hosts') return current;
            if (command === 'read_workspace') return emptyWorkspace;
            const session = args && 'session' in args ? args.session : undefined;
            if (!JSON.stringify(session).includes(`"revision":"${current.revision}"`)) return Promise.reject('stale');
            if (command === 'preview_host_block') {
                sent = session;
                return { id: 'p', file, line: 8, earlier: [], diff: [] };
            }
            if (failing && command === 'read_host_block' && current.revision === 'external') {
                failing = false;
                return Promise.reject('unavailable');
            }
            const draft = { alias: 'reports', destination: '', user: '', port: '', identities: [] };
            const given = typeof session === 'object' && session && 'text' in session ? session.text : undefined;
            return { draft, text: given ?? text };
        });
        const user = openHosts();
        const change = () => {
            current = { ...current, revision: 'external' };
        };
        await user.click(await screen.findByRole('button', { name: 'All directives' }));
        const dialog = within(await screen.findByRole('dialog'));
        await user.click(dialog.getByRole('switch', { name: 'Compression' }));
        if (stage === 'Apply changes') change();
        await user.click(dialog.getByRole('button', { name: 'Apply changes' }));
        if (stage !== 'Apply changes') {
            await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', false));
            change();
            await user.click(screen.getByRole('button', { name: 'Save' }));
            await user.click(await screen.findByRole('button', { name: 'Reload and keep draft' }));
            if (stage !== 'Save') await user.click(await screen.findByRole('button', { name: 'Retry' }));
        } else {
            await user.click(await dialog.findByRole('button', { name: 'Reload and keep draft' }));
            const apply = await dialog.findByRole('button', { name: 'Apply changes' });
            await waitFor(() => expect(apply).toHaveProperty('disabled', false));
            await user.click(apply);
        }
        await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', false));
        await user.click(screen.getByRole('button', { name: 'Save' }));
        await waitFor(() => expect(sent).toMatchObject({ text: expect.stringContaining('Compression no') }));
    },
);

it('applies, reviews and saves a host from the keyboard, and Escape in the review keeps the draft', async () => {
    const text = 'Host reports\n    Compression yes\n';
    const draft = { alias: 'reports', destination: '', user: '', port: '', identities: [] };
    const block = {
        ...report.blocks[1],
        aliases: ['reports'],
        readOnly: null,
        settings: [],
        directives: [{ file, line: 9, name: 'Compression', value: 'yes' }],
    };
    const current = { ...report, diagnostics: [], createReason: null, blocks: [block] };
    const saved = vi.fn();
    mockIPC((command, args) => {
        if (command === 'read_hosts') return current;
        if (command === 'read_workspace') return emptyWorkspace;
        if (command === 'preview_host_block') return { id: 'p', file, line: 8, earlier: [], diff: [] };
        if (command === 'save_host') {
            saved(args);
            return { report: current };
        }
        const session = args && 'session' in args ? args.session : undefined;
        const given = typeof session === 'object' && session && 'text' in session ? session.text : undefined;
        return { draft, text: given ?? text };
    });
    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'All directives' }));
    const sheet = within(await screen.findByRole('dialog'));
    await user.click(sheet.getByRole('switch', { name: 'Compression' }));
    await user.keyboard('{Control>}s{/Control}');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', false));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.keyboard('{Control>}s{/Control}');
    await screen.findByRole('button', { name: 'Save changes' });
    expect(saved).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('switch', { name: 'Compression' }).getAttribute('aria-checked')).toBe('false');
    await user.keyboard('{Control>}s{/Control}');
    await screen.findByRole('button', { name: 'Save changes' });
    await user.keyboard('{Control>}s{/Control}');
    await waitFor(() => expect(saved).toHaveBeenCalledExactlyOnceWith({ id: 'p' }));
});

it('says so when a changed switch no longer exists after a reload', async () => {
    const block = {
        ...report.blocks[1],
        aliases: ['reports'],
        readOnly: null,
        settings: [],
        directives: [{ file, line: 9, name: 'Compression', value: 'yes' }],
    };
    let current = { ...report, diagnostics: [], createReason: null, blocks: [block] };
    mockIPC((command, args) => {
        if (command === 'read_hosts') return current;
        if (command === 'read_workspace') return emptyWorkspace;
        if (JSON.stringify(args).includes('"revision":"external"'))
            return { text: 'Host reports\n    ForwardAgent yes\n' };
        return Promise.reject('stale');
    });
    const user = openHosts();
    const toggle = await screen.findByRole('switch', { name: 'Compression' });
    current = { ...current, revision: 'external' };
    await user.click(toggle);
    await user.click(await screen.findByRole('button', { name: 'Reload and keep draft' }));
    expect(await screen.findByText(/changes to them were not kept: Compression/)).toBeDefined();
    expect(screen.getByRole('switch', { name: 'ForwardAgent' }).getAttribute('aria-checked')).toBe('true');
});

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
    expect(document.activeElement).toBe(screen.getByLabelText('Alias'));
    expect(screen.getByPlaceholderText('New host')).toBe(screen.getByLabelText('Alias'));
    const alias = screen.getByLabelText('Alias');
    const destination = screen.getByLabelText('Destination');

    await user.type(alias, 'newbox*');
    expect(destination.getAttribute('aria-required')).not.toBe('true');
    await user.keyboard('{Backspace}');
    expect(destination.getAttribute('aria-required')).toBe('true');
    await user.type(destination, 'internal.net');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const save = await screen.findByRole('button', { name: 'Save changes' });
    expect(calls).toEqual(['read_hosts', 'preview_host_block']);
    await user.click(save);
    expect((await screen.findByRole('table')).textContent).toContain('newbox');
    expect(calls).toEqual(['read_hosts', 'preview_host_block', 'save_host']);
});

it('keeps directive edits in a new host inspector and includes them in the reviewed draft', async () => {
    const draft = { alias: 'newbox', destination: 'internal.net', user: '', port: '', identities: [] };
    const text = 'Host newbox\n  HostName internal.net\n';
    let reviewed: unknown;

    mockIPC((command, args) => {
        if (command === 'read_hosts')
            return { status: 'empty', revision: 'before', createReason: null, blocks: [], diagnostics: [] };
        if (command === 'read_workspace') return emptyWorkspace;
        if (command === 'read_host_block') {
            const session = args && 'session' in args ? args.session : undefined;
            const updated = session && typeof session === 'object' && 'text' in session ? session.text : undefined;

            return { draft, text: updated || text };
        }
        if (command === 'preview_host_block') {
            reviewed = args;

            return { id: 'draft', file: '~/.ssh/config', line: 1, earlier: [], diff: [] };
        }

        throw new Error('Unexpected write');
    });

    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'New host' }));
    await user.type(screen.getByLabelText('Alias'), draft.alias);
    await user.type(screen.getByLabelText('Destination'), draft.destination);
    await user.click(screen.getByRole('button', { name: 'All directives' }));
    await user.type(await screen.findByRole('textbox', { name: 'ProxyJump' }), 'jump');
    await user.click(screen.getByRole('button', { name: 'Apply changes' }));
    expect(await screen.findByDisplayValue('jump')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Save changes' });
    expect(reviewed).toMatchObject({
        session: { revision: 'before', row: null, draft, text: `${text}  ProxyJump jump\n` },
    });
});

it('keeps a new host draft across a stale preview and reviews against the refreshed revision', async () => {
    let revision = 'before';
    const previews: unknown[] = [];

    mockIPC((command, args) => {
        if (command === 'read_hosts')
            return { status: 'empty', revision, createReason: null, blocks: [], diagnostics: [] };
        if (command === 'read_workspace') return emptyWorkspace;
        if (command === 'preview_host_block') {
            previews.push(args);

            if (revision === 'before') throw 'stale';

            return {
                id: 'fresh',
                file: '~/.ssh/config',
                line: 1,
                earlier: [],
                diff: [{ kind: 'add', line: 1, text: 'Host newbox' }],
            };
        }

        throw new Error('Unexpected write');
    });

    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'New host' }));
    await user.type(screen.getByLabelText('Alias'), 'newbox');
    await user.type(screen.getByLabelText('Destination'), 'internal.net');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Reload and keep draft' });
    expect(scroll.mock.contexts).toContain(screen.getByRole('alert'));
    scroll.mockRestore();
    revision = 'after';
    await user.click(screen.getByRole('button', { name: 'Reload and keep draft' }));
    await screen.findByRole('button', { name: 'Save' });
    expect(screen.getByDisplayValue('newbox')).toBeDefined();
    expect(screen.getByDisplayValue('internal.net')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Save changes' });
    expect(previews).toMatchObject([
        { session: { revision: 'before', row: null } },
        { session: { revision: 'after', row: null, draft: { alias: 'newbox', destination: 'internal.net' } } },
    ]);
});

it('keeps the filtered selection while a new host draft is cancelled', async () => {
    const blocks = report.blocks.map((block) => ({ ...block, readOnly: null }));
    const base = { ...unused, file, attached: true, icon: '', annotations: [], description: '', groups: ['g'] };
    const machines = [
        { ...base, id: 'a', alias: 'other' },
        { ...base, id: 'b', alias: 'reports' },
    ];

    mockIPC((command) => {
        if (command === 'read_hosts') return { ...report, diagnostics: [], createReason: null, blocks };
        if (command === 'read_workspace') return { machines, groups: [{ id: 'g', name: 'Production' }] };

        throw new Error('Unexpected write');
    });

    const user = openHosts();
    await user.click(await screen.findByRole('button', { name: 'Production' }));
    const search = screen.getByRole('searchbox');
    await user.type(search, 'reports');
    await user.click(screen.getByRole('button', { name: 'reports' }));
    await user.click(screen.getByRole('button', { name: 'New host' }));

    expect(search).toBe(screen.getByDisplayValue('reports'));
    expect(search.closest('[inert]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'reports', pressed: true })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Production' }).hasAttribute('disabled')).toBe(true);
    expect(document.activeElement).toBe(screen.getByLabelText('Alias'));
    expect(screen.getByRole('button', { name: 'All directives' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Add identity file' })).toBeDefined();

    await user.type(screen.getByLabelText('Alias'), 'newbox');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByDisplayValue('reports')).toBe(search);
    expect(screen.getByRole('button', { name: 'reports', pressed: true })).toBeDefined();
    expect(screen.getByDisplayValue('analyst')).toBeDefined();
});

it('offers native recovery guidance without asking desktop users to open the app', async () => {
    mockIPC(() => Promise.reject('homeUnavailable'));
    const user = openHosts();
    expect(await screen.findByText('Cannot locate your home folder')).toBeDefined();
    mockIPC(() => Promise.reject('readFailed'));
    await user.click(screen.getByRole('button', { name: 'Reload' }));
    expect(await screen.findByText('The SSH reader stopped unexpectedly')).toBeDefined();
    expect(screen.queryByText(/Open sshoji/)).toBeNull();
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

const version = { id: 7, file, alias: 'reports', change: 'edit', savedAt: 1_700_000_000 };

function mockVersions(answer: (command: string) => unknown = () => undefined) {
    const calls = vi.fn((command: string, _args?: unknown) => {
        const given = answer(command);

        if (given !== undefined) return given;
        if (command === 'read_hosts') return editable;
        if (command === 'read_workspace') return emptyWorkspace;
        if (command === 'read_versions') return [version, { ...version, id: 6, alias: 'other', change: 'delete' }];
        if (command === 'save_host')
            return { report: editable, version: 8, backup: '~/.sshoji/backups/work/2.conf', workspacePending: false };
        if (command === 'preview_restore')
            return {
                id: 'approved',
                file,
                line: 9,
                earlier: [],
                changed: true,
                diff: [{ kind: 'add', line: 9, text: '  HostName old.example' }],
            };

        throw command;
    });

    mockIPC(calls);

    return calls;
}

const editable: HostReport = {
    ...report,
    diagnostics: [],
    createReason: null,
    blocks: report.blocks.map((block) => ({ ...block, readOnly: null })),
};

it('restores an earlier version only after its changes are approved, and offers to undo that too', async () => {
    const calls = mockVersions();
    const user = openHosts();
    await screen.findByRole('searchbox');
    await user.click(screen.getByRole('button', { name: 'Earlier versions' }));
    expect(await screen.findByRole('button', { name: /Before deleting other/ })).toBeDefined();
    await user.click(screen.getByRole('button', { name: /Before editing reports/ }));

    const review = await screen.findByRole('dialog', { name: 'Restore earlier version' });
    expect(await within(review).findByText('  HostName old.example', { normalizer: String })).toBeDefined();
    expect(within(review).getByText(/also undoes the later changes/)).toBeDefined();
    expect(calls).toHaveBeenCalledWith('preview_restore', { version: 7 });
    expect(calls.mock.calls.filter(([command]) => command === 'preview_restore')).toHaveLength(1);
    expect(calls).not.toHaveBeenCalledWith('save_host', expect.anything());

    await user.click(within(review).getByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: /Before editing reports/ }));
    await user.click(await screen.findByRole('button', { name: 'Restore' }));
    expect(calls).toHaveBeenCalledWith('save_host', { id: 'approved' });
    expect(await screen.findByText('Earlier version restored.')).toBeDefined();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await screen.findByRole('dialog', { name: 'Restore earlier version' });
    expect(calls).toHaveBeenLastCalledWith('preview_restore', { version: 8 });
});

it('undoes a save with the keyboard but leaves undo in a text field alone', async () => {
    const calls = mockVersions();
    const user = openHosts();
    const search = await screen.findByRole('searchbox');
    await user.click(screen.getByRole('button', { name: 'Earlier versions' }));
    await user.click(await screen.findByRole('button', { name: /Before editing reports/ }));
    await user.click(await screen.findByRole('button', { name: 'Restore' }));
    await screen.findByText('Earlier version restored.');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    expect(fireEvent.keyDown(search, { key: 'z', metaKey: true })).toBe(true);
    expect(calls).not.toHaveBeenCalledWith('preview_restore', { version: 8 });
    expect(fireEvent.keyDown(document.body, { key: 'z', metaKey: true })).toBe(false);
    await screen.findByRole('dialog', { name: 'Restore earlier version' });
    expect(calls).toHaveBeenCalledWith('preview_restore', { version: 8 });
    expect(fireEvent.keyDown(document.body, { key: 'z', metaKey: true })).toBe(true);
});

it('explains why a version cannot be restored and says when nothing was restored', async () => {
    let failure = 'backupUnavailable';
    mockVersions((command) => {
        if (command === 'preview_restore' && failure) return Promise.reject(failure);
        if (command === 'save_host') return Promise.reject('stale');

        return undefined;
    });
    const user = openHosts();
    await screen.findByRole('searchbox');
    await user.click(screen.getByRole('button', { name: 'Earlier versions' }));

    for (const [error, text] of [
        ['backupUnavailable', /missing or not safe to read/],
        ['noChanges', /already matches/],
    ] satisfies [string, RegExp][]) {
        failure = error;
        await user.click(await screen.findByRole('button', { name: /Before editing reports/ }));
        expect((await screen.findByRole('alert')).textContent).toMatch(text);
        expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull();
        await user.click(screen.getByRole('button', { name: 'Cancel' }));
    }

    failure = '';
    await user.click(await screen.findByRole('button', { name: /Before editing reports/ }));
    await user.click(await screen.findByRole('button', { name: 'Restore' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Nothing was restored');
});

it('says when the earlier versions cannot be read', async () => {
    mockVersions((command) => (command === 'read_versions' ? Promise.reject('failed') : undefined));
    const user = openHosts();
    await screen.findByRole('searchbox');
    await user.click(screen.getByRole('button', { name: 'Earlier versions' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Could not read the earlier versions');
});
