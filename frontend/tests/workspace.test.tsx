import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { emit, TauriEvent } from '@tauri-apps/api/event';
import { clearMocks } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type { ImportResult } from '@/app/keys/types';
import { Providers } from '@/core/providers';
import { createAppRouter } from '@/router';
import { mockIPC, unused } from './ipc';

afterEach(async () => {
    cleanup();
    // Listening stops asynchronously, and needs the mocks until then.
    await act(async () => {});
    clearMocks();
});

async function openPlaces() {
    const file = '~/.ssh/config';

    mockIPC((command) => {
        if (command === 'read_keys') {
            const keys = ['~/.ssh/k1', '~/.ssh/k2'].map((path) => ({
                path,
                kind: 'private',
                status: 'ready',
                links: [{ row: 0, alias: 'one', declared: path, origin: 'explicit' }],
            }));

            return { revision: 'rev', partial: false, keys };
        }
        if (command === 'read_workspace') {
            const machines = ['one', 'two', 'three'].map((alias) => ({
                ...unused,
                file,
                attached: true,
                id: alias,
                alias,
                description: '',
                icon: '',
                color: '',
                groups: alias === 'three' ? ['g'] : [],
                annotations: [],
            }));

            return { machines, groups: [{ id: 'g', name: 'Production' }] };
        }
        if (command !== 'read_hosts') return Promise.reject('unavailable');

        return {
            revision: 'rev',
            status: 'ready',
            diagnostics: [],
            createReason: null,
            blocks: ['one', 'two', 'three'].map((alias, line) => ({
                kind: 'host',
                file,
                line,
                aliases: [alias],
                settings: [],
                conditions: [],
                readOnly: null,
            })),
        };
    });

    render(
        <Providers>
            <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/'] }))} />
        </Providers>,
    );
    await screen.findByRole('button', { name: /Production/ }, { timeout: 4000 });

    return {
        user: userEvent.setup(),
        row: (name: string) => screen.getByRole('button', { name }),
        go: (name: 'Back' | 'Forward') => screen.getByRole<HTMLButtonElement>('button', { name }),
        shown: (name: string) => expect(screen.getByRole('region', { name })).toBeDefined(),
        section: (name: string) => expect(screen.getByRole('tab', { name }).getAttribute('aria-selected')).toBe('true'),
    };
}

it('goes back and forward through hosts, groups and sections', async () => {
    const { user, row, go, shown, section } = await openPlaces();

    expect([go('Back').disabled, go('Forward').disabled]).toEqual([true, true]);
    await user.click(row('two'));
    await user.click(screen.getByRole('button', { name: /Production/ }));
    shown('three');
    await user.click(screen.getByRole('tab', { name: 'Keys' }));
    section('Keys');

    await user.click(go('Back'));
    section('Hosts');
    shown('three');
    await user.keyboard('{Meta>}[[{/Meta}');
    shown('two');
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}');
    shown('one');
    expect(document.activeElement).toBe(row('one'));
    expect(go('Back').disabled).toBe(true);

    await user.keyboard('{Meta>}]{/Meta}');
    shown('two');
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    shown('three');
    await user.click(go('Forward'));
    section('Keys');
    expect(go('Forward').disabled).toBe(true);

    await user.click(go('Back'));
    await user.click(screen.getByRole('tab', { name: 'Files' }));
    expect(go('Forward').disabled).toBe(true);
});

it('counts a walk through the list as one step and keeps the search', async () => {
    const { user, row, go, shown } = await openPlaces();

    await user.click(row('two'));
    await user.click(row('one'));
    await user.keyboard('{ArrowDown}{ArrowDown}');
    shown('three');
    await user.click(go('Back'));
    shown('two');

    const search = screen.getByRole('searchbox');

    await user.type(search, 'o');
    await user.click(row('one'));
    await user.click(go('Back'));
    shown('two');
    expect(search).toHaveProperty('value', 'o');
});

it('keeps a search made after a link opened the host', async () => {
    const { user, go, shown } = await openPlaces();

    await user.click(screen.getByRole('tab', { name: 'Keys' }));
    await user.click(await screen.findByRole('button', { name: /^one/ }));
    shown('one');

    const search = screen.getByRole('searchbox');

    await user.type(search, 'one');
    await user.click(screen.getByRole('tab', { name: 'Files' }));
    await user.click(go('Back'));
    shown('one');
    expect(search).toHaveProperty('value', 'one');
});

it('leaves the focus in the search after going forward to a row', async () => {
    const { user, row, go, shown } = await openPlaces();

    await user.click(screen.getByRole('tab', { name: 'Keys' }));
    await user.click(row('~/.ssh/k1'));
    await user.click(go('Back'));
    await user.click(go('Forward'));
    expect(document.activeElement).toBe(row('~/.ssh/k1'));

    const search = screen.getByRole('searchbox');

    await user.type(search, 'k2');
    shown('~/.ssh/k2');
    await user.clear(search);
    expect(document.activeElement).toBe(search);
});

it('filters keys by a saved folder and forgets it', async () => {
    const forgotten: unknown[] = [];
    let folders = [
        { path: '~/a/.devops', missing: false },
        { path: '~/a/.dev', missing: true },
    ];

    mockIPC((command, args) => {
        if (command === 'forget_key_folder') {
            forgotten.push(args);
            folders = folders.slice(1);

            return null;
        }
        if (command === 'read_workspace') return { machines: [], groups: [], keys: [] };
        if (command === 'read_keys') {
            const keys = ['~/.ssh/main', '~/a/.devops/deploy'].map((path) => ({
                path,
                kind: 'private',
                status: 'available',
                links: [],
            }));

            return { revision: 'rev', partial: false, keys, folders };
        }
        if (command !== 'read_hosts') return Promise.reject('unavailable');

        return { revision: 'rev', status: 'ready', diagnostics: [], createReason: null, blocks: [] };
    });
    render(
        <Providers>
            <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/'] }))} />
        </Providers>,
    );

    const user = userEvent.setup();

    await user.click(await screen.findByRole('tab', { name: 'Keys' }));

    const folder = await screen.findByRole('button', { name: 'a/.devops' });

    await user.click(folder);
    expect(screen.queryByRole('button', { name: '~/.ssh/main' })).toBeNull();
    expect(screen.getByRole('button', { name: '~/a/.devops/deploy' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'a/.dev' }));
    expect(screen.queryByRole('button', { name: '~/a/.devops/deploy' })).toBeNull();

    await user.click(folder);
    fireEvent.contextMenu(folder);
    await user.click(await screen.findByRole('menuitem', { name: /Forget folder/, hidden: true }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'a/.devops' })).toBeNull());
    expect(forgotten).toEqual([{ path: '~/a/.devops' }]);
    expect(await screen.findByRole('button', { name: '~/.ssh/main' })).toBeDefined();
});

it('leaves Option with an arrow to text and stays put while an edit is unsaved', async () => {
    const { user, row, go, shown } = await openPlaces();

    await user.click(row('two'));
    await user.click(screen.getByRole('searchbox'));
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}');
    shown('two');

    await user.click(screen.getAllByRole('button', { name: 'New host' })[0]);
    expect(go('Back').disabled).toBe(true);
    await user.keyboard('{Meta>}[[{/Meta}');
    expect(screen.queryByRole('region', { name: 'one' })).toBeNull();
});

it.each([['alpha'], ['beta', 'alpha', '!excluded']])(
    'updates only the chosen machine’s appearance for %s',
    async (...aliases) => {
        const file = '~/.ssh/config';
        const machine = {
            ...unused,
            file,
            attached: true,
            id: 'm',
            alias: 'alpha',
            description: 'Build',
            icon: '',
            color: '',
            groups: ['g'],
            annotations: [],
        };
        const groups = [{ id: 'g', name: 'Production' }];
        const others = aliases.includes('beta') ? [{ ...machine, id: 'b', alias: 'beta', description: 'Other' }] : [];
        const writes: unknown[] = [];

        mockIPC((command, args) => {
            if (command === 'read_workspace') return { machines: [machine, ...others], groups };
            if (command === 'read_keys') return { revision: 'rev', partial: false, keys: [] };
            if (command === 'update_machine') {
                writes.push(args);

                return { machines: [{ ...machine, color: 'green', icon: 'database' }, ...others], groups };
            }

            return {
                revision: 'rev',
                status: 'ready',
                diagnostics: [],
                createReason: null,
                blocks: [{ kind: 'host', file, line: 1, aliases, settings: [], conditions: [], readOnly: null }],
            };
        });

        const user = userEvent.setup();
        const router = createAppRouter(createMemoryHistory({ initialEntries: ['/'] }));

        render(
            <Providers>
                <RouterProvider router={router} />
            </Providers>,
        );

        const symbol = await screen.findByRole('button', { name: 'Edit icon and color' });

        async function pickAlias() {
            if (others.length) await user.click(screen.getByRole('button', { name: 'alpha' }));
        }

        await user.click(screen.getByDisplayValue('Build'));
        await user.tab();
        await user.dblClick(symbol);
        await pickAlias();
        await user.click(screen.getByLabelText('Red'));
        await user.keyboard('{Escape}');
        expect(writes).toEqual([]);
        fireEvent.contextMenu(symbol);
        await pickAlias();
        await user.click(screen.getByLabelText('Green'));
        await user.click(screen.getByLabelText('Database'));
        await user.click(screen.getByRole('button', { name: 'Done' }));
        expect(writes).toEqual([
            { revision: 'rev', id: 'm', description: 'Build', groups: ['g'], color: 'green', icon: 'database' },
        ]);
        expect(screen.queryByRole('button', { name: 'Save details' })).toBeNull();
        await user.dblClick(screen.getByRole('button', { name: 'Edit icon and color' }));
        await pickAlias();
        expect(screen.getByRole('radio', { name: 'Database', checked: true })).toBeDefined();
        expect(screen.getByRole('radio', { name: 'Green', checked: true })).toBeDefined();
    },
);

it('edits the selected key’s icon and color without replacing group membership', async () => {
    const path = '~/.ssh/build-key';
    const metadata = { path, groups: ['g'], icon: 'key', color: 'blue' };
    const workspace = { machines: [], groups: [{ id: 'g', name: 'Work' }], keys: [metadata] };
    const writes: unknown[] = [];

    mockIPC((command, args) => {
        if (command === 'read_workspace') return workspace;
        if (command === 'read_keys') {
            return {
                revision: 'rev',
                partial: false,
                keys: [{ path, status: 'available', kind: 'private', links: [] }],
            };
        }
        if (command === 'update_key') {
            writes.push(args);

            return { ...workspace, keys: [{ ...metadata, icon: 'database', color: 'bright-green' }] };
        }

        return { revision: 'rev', status: 'empty', diagnostics: [], blocks: [] };
    });

    const user = userEvent.setup();
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/'] }));

    render(
        <Providers>
            <RouterProvider router={router} />
        </Providers>,
    );

    await user.click(await screen.findByRole('tab', { name: 'Keys' }));
    const symbol = await screen.findByRole('button', { name: 'Edit icon and color' });

    await user.dblClick(symbol);
    await user.click(screen.getByLabelText('Red'));
    await user.keyboard('{Escape}');
    expect(writes).toEqual([]);

    fireEvent.contextMenu(symbol);
    expect(screen.getByRole('radio', { name: 'Pastel', checked: true })).toBeDefined();
    expect(screen.getByRole('radio', { name: 'Blue', checked: true })).toBeDefined();
    await user.click(screen.getByLabelText('Bright'));
    expect(screen.getByRole('radio', { name: 'Blue', checked: false })).toBeDefined();
    await user.click(screen.getByLabelText('Green'));
    await user.click(screen.getByLabelText('Database'));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(writes).toEqual([{ path, groups: ['g'], revision: 'rev', icon: 'database', color: 'bright-green' }]);

    await user.click(symbol);
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('radio', { name: 'Bright', checked: true })).toBeDefined();
    expect(screen.getByRole('radio', { name: 'Green', checked: true })).toBeDefined();
    expect(screen.getByRole('radio', { name: 'Database', checked: true })).toBeDefined();
});

it('refreshes key links after a host edit and preserves other explicit identities', async () => {
    const file = '~/.ssh/config';
    const paths = ['~/.ssh/first', '~/.ssh/second'];
    let revision = 'original';

    function report() {
        const settings = paths.map((value, index) => ({ file, line: index + 2, name: 'IdentityFile', value }));

        return {
            revision,
            status: 'ready',
            diagnostics: [],
            createReason: null,
            blocks: [{ kind: 'host', file, line: 1, aliases: ['alpha'], settings, conditions: [], readOnly: null }],
        };
    }

    mockIPC(
        (command, args) => {
            if (command === 'choose_identity') {
                const choice = choices.shift();

                return choice === 'unsafe' ? Promise.reject(choice) : (choice ?? null);
            }
            if (command === 'read_hosts') return report();
            if (command === 'read_workspace')
                return {
                    machines: [],
                    groups: [
                        { id: 'work', name: 'Work', color: 'blue' },
                        { id: 'hosts-only', name: 'Hosts only', keys: false },
                    ],
                    keys: [{ path: '~/.ssh/another', icon: '', groups: ['work', 'hosts-only'] }],
                };
            if (command === 'read_keys')
                return {
                    revision,
                    partial: false,
                    keys: [...paths, '~/.ssh/%h', '~/.ssh/another', '~/.ssh/loose'].map((path) => ({
                        path,
                        kind: 'private',
                        status: 'available',
                        algorithm: 'ssh-ed25519',
                        fingerprint: null,
                        links: paths.includes(path)
                            ? [{ row: 0, alias: 'alpha', declared: path, origin: 'explicit' }]
                            : [],
                    })),
                };
            if (command === 'preview_host_block') {
                expect(args).toMatchObject({ session: { row: 0, draft: { identities: ['~/.ssh/second'] } } });
                return {
                    id: 'review',
                    file,
                    line: 1,
                    earlier: [],
                    diff: [{ kind: 'remove', line: 2, text: 'IdentityFile ~/.ssh/first' }],
                };
            }
            if (command === 'save_host') {
                paths.shift();
                revision = 'saved';
                return { report: report(), backup: null, version: 1, workspacePending: false };
            }

            throw new Error(command);
        },
        { shouldMockEvents: true },
    );

    const user = userEvent.setup();
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/'] }));

    render(
        <Providers>
            <RouterProvider router={router} />
        </Providers>,
    );
    // Unsafe, already assigned, cancelled, then a key in a project folder.
    const choices: (string | null)[] = ['unsafe', '~/.ssh/first', null, '~/app/.devops/deploy'];

    await user.click(await screen.findByRole('button', { name: /~\/\.ssh\/second/ }));

    const inventory = await screen.findByRole('tabpanel', { name: 'Keys' });

    expect((await within(inventory).findByRole('button', { name: paths[1] })).getAttribute('aria-pressed')).toBe(
        'true',
    );
    await user.click(screen.getByRole('tab', { name: 'Hosts' }));
    await user.click(screen.getByRole('button', { name: 'Add identity file' }));

    const add = await screen.findByRole('dialog', { name: 'Add identity file' });

    expect(
        within(add)
            .getAllByRole('group')
            .map((group) => [group.getAttribute('aria-label'), within(group).getByRole('button').textContent]),
    ).toEqual([
        ['Work', 'another~/.ssh/another'],
        ['Ungrouped', 'loose~/.ssh/loose'],
    ]);

    const chooseFile = within(add).getByRole('button', { name: 'Choose a file…' });

    await user.click(chooseFile);
    expect((await within(add).findByRole('alert')).textContent).toContain('chmod 600');
    await user.click(chooseFile);
    expect((await within(add).findByRole('alert')).textContent).toContain('already uses');
    await user.click(chooseFile);
    expect(within(add).queryByRole('alert')).toBeNull();
    await user.click(chooseFile);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('~/app/.devops')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Remove identity file 3' }));
    await user.click(screen.getByRole('button', { name: 'Add identity file' }));
    await user.click(
        within(await screen.findByRole('dialog', { name: 'Add identity file' })).getByRole('button', {
            name: /another/,
        }),
    );
    expect(screen.getByRole('button', { name: '~/.ssh/another' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Remove identity file 3' }));
    await user.click((await screen.findAllByRole('button', { name: 'Swap' }))[1]);

    const picker = await screen.findByRole('dialog', { name: 'Replace identity file 2' });
    const search = within(picker).getByRole('searchbox', { name: 'Search known keys' });

    expect(document.activeElement).toBe(search);
    expect(within(picker).queryByRole('button', { name: /%h/ })).toBeNull();
    expect(within(picker).getByRole('button', { name: /another/ })).toBeDefined();
    await user.type(search, 'does-not-exist');
    expect(within(picker).getByText('No matching keys.')).toBeDefined();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Replace identity file 2' })).toBeNull();
    await user.click((await screen.findAllByRole('button', { name: 'Swap' }))[1]);
    expect(
        within(await screen.findByRole('dialog', { name: 'Replace identity file 2' })).getByRole('searchbox'),
    ).toHaveProperty('value', '');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click((await screen.findAllByRole('button', { name: 'Swap' }))[1]);

    const replace = await screen.findByRole('dialog', { name: 'Replace identity file 2' });

    await user.type(within(replace).getByRole('searchbox'), 'another');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByRole('button', { name: '~/.ssh/first' })).toBeDefined();
    expect(screen.getByRole('button', { name: '~/.ssh/another' })).toBeDefined();
    expect(screen.queryByRole('button', { name: '~/.ssh/second' })).toBeNull();
    await user.click((await screen.findAllByRole('button', { name: 'Swap' }))[1]);

    const restore = await screen.findByRole('dialog', { name: 'Replace identity file 2' });

    await user.click(within(restore).getByRole('button', { name: /second/ }));
    await user.click((await screen.findAllByRole('button', { name: /Remove identity/i }))[0]);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Save changes' }));
    const table = await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: 'Hide sidebar' }));
    expect(screen.queryByRole('tab', { name: 'Keys' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Show sidebar' }));
    expect(screen.getByRole('table')).toBe(table);
    await user.click(screen.getByRole('tab', { name: 'Keys' }));

    const panel = await screen.findByRole('tabpanel', { name: 'Keys' });

    expect(await within(panel).findByRole('button', { name: '~/.ssh/second' })).toBeDefined();
    expect(within(panel).getByText('alpha')).toBeDefined();
    expect(panel.textContent).not.toContain('~/.ssh/first');
    expect(within(panel).getByRole('button', { name: 'Undo' })).toBeDefined();
});

it('retains the selected source block and only its visible aliases’ inherited keys when filtering', async () => {
    const block = { kind: 'host', file: '~/.ssh/config', readOnly: null, conditions: [], settings: [] };
    const aliases = ['outside', 'first', 'reports', 'finance'];
    const blocks = [
        { ...block, line: 1, aliases: ['outside'] },
        { ...block, line: 2, aliases: ['first'] },
        { ...block, line: 3, aliases: ['reports', 'finance', '!legacy'] },
    ];
    const machines = aliases.map((alias) => ({
        ...unused,
        id: alias,
        alias,
        description: '',
        attached: true,
        groups: ['first', 'reports'].includes(alias) ? ['g'] : [],
        icon: '',
        annotations: [],
    }));
    const keys = ['reports', 'finance'].map((alias) => ({
        path: `~/.ssh/${alias}.pem`,
        status: 'available',
        kind: 'private',
        algorithm: null,
        fingerprint: null,
        links: [{ alias, row: 2, origin: 'inherited', declared: `~/.ssh/${alias}.pem` }],
    }));
    mockIPC((command) => {
        if (command === 'read_keys') return { revision: 'current', partial: false, keys };
        if (command === 'read_workspace') return { machines, groups: [{ id: 'g', name: 'Work' }] };
        return { revision: 'current', blocks, diagnostics: [], status: 'ready', createReason: null };
    });
    const user = userEvent.setup();
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/'] }));
    render(
        <Providers>
            <RouterProvider router={router} />
        </Providers>,
    );
    await user.click(await screen.findByRole('button', { name: 'reports finance !legacy' }));
    expect(await screen.findAllByText('finance.pem')).toHaveLength(2);
    expect(screen.getByText(/Pattern/)).toBeDefined();
    await user.click(await screen.findByRole('button', { name: 'Work' }));
    const detail = screen.getByRole('region', { name: 'reports' });
    expect(within(detail).queryByRole('button', { name: 'Test connection' })).toBeNull();
    expect(detail.textContent).toContain('reports.pem');
    expect(detail.textContent).not.toContain('finance.pem');
    const field = screen.getByRole('searchbox');
    await user.type(field, 'finance.pem');
    expect(screen.getByText('No matching blocks')).toBeDefined();
    await user.keyboard('{Escape}{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'reports' }));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'reports' }));
});

it('opens the exact host from a key, past an active search and group filter', async () => {
    const block = { kind: 'host', file: '~/.ssh/config', readOnly: null, conditions: [], settings: [] };
    const blocks = ['alpha', 'work', 'work'].map((alias, index) => ({ ...block, line: index + 1, aliases: [alias] }));
    const machine = { ...unused, description: '', attached: true, icon: '', annotations: [] };
    mockIPC((command) => {
        if (command === 'read_keys')
            return {
                revision: 'current',
                partial: false,
                keys: [
                    {
                        path: '~/.ssh/id',
                        status: 'available',
                        kind: 'private',
                        algorithm: null,
                        fingerprint: null,
                        links: [{ alias: 'work', row: 2, origin: 'explicit', declared: '~/.ssh/id' }],
                    },
                ],
            };
        if (command === 'read_workspace')
            return {
                machines: [{ ...machine, id: 'a', alias: 'alpha', groups: ['g'] }],
                groups: [{ id: 'g', name: 'Production' }],
            };
        return { revision: 'current', blocks, diagnostics: [], status: 'ready', createReason: null };
    });
    const user = userEvent.setup();
    render(
        <Providers>
            <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/'] }))} />
        </Providers>,
    );

    await user.click(await screen.findByRole('button', { name: 'Production' }));
    await user.type(screen.getByRole('searchbox'), 'alpha');

    for (let visit = 0; visit < 2; visit++) {
        await user.click(screen.getByRole('tab', { name: 'Keys' }));
        await user.click(await screen.findByRole('button', { name: 'work' }));

        const panel = await screen.findByRole('tabpanel', { name: 'Hosts' });
        const rows = within(panel).getAllByRole('button', { name: 'work' });

        expect(rows.map((row) => row.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
        expect(document.activeElement).toBe(rows[1]);
        await user.click(within(panel).getByRole('button', { name: 'alpha' }));
    }

    // A later selection must survive the opened host leaving and rejoining the list.
    await user.click(screen.getByRole('button', { name: 'Production' }));
    await user.click(screen.getByRole('button', { name: 'All groups' }));
    expect(screen.getByRole('button', { name: 'alpha' }).getAttribute('aria-pressed')).toBe('true');
});

it('returns from key inventory without losing a host draft', async () => {
    mockIPC((command) => {
        if (command === 'read_workspace') return { machines: [], groups: [] };
        if (command === 'read_keys')
            return {
                revision: 'missing',
                partial: false,
                keys: [
                    {
                        path: '~/.ssh/test.pub',
                        kind: 'public',
                        status: 'available',
                        algorithm: 'ssh-ed25519',
                        fingerprint: null,
                        links: [],
                    },
                ],
            };

        return { status: 'missing', revision: 'missing', createReason: null, blocks: [], diagnostics: [] };
    });
    const user = userEvent.setup();
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/'] }));
    render(
        <Providers>
            <RouterProvider router={router} />
        </Providers>,
    );

    const hosts = await screen.findByRole('tab', { name: 'Hosts' });
    await user.click(hosts);
    await user.keyboard('{ArrowDown}');
    expect(await screen.findByText('~/.ssh/test.pub')).toBeDefined();
    expect(screen.queryByRole('tabpanel', { name: 'Hosts' })).toBeNull();

    await user.click(hosts);
    const panel = await screen.findByRole('tabpanel', { name: 'Hosts' });
    expect(panel.contains(await screen.findByText('No SSH config found'))).toBe(true);
    expect(screen.queryByRole('tabpanel', { name: 'Keys' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'New host' }));
    await user.type(screen.getByLabelText('Alias'), 'not-saved');
    await user.click(screen.getByRole('tab', { name: 'Keys' }));
    await user.click(hosts);
    expect(await screen.findByDisplayValue('not-saved')).toBeDefined();
});

const imported: ImportResult = {
    source: '/Downloads/work',
    destination: '~/.ssh/work',
    fingerprint: 'SHA256:sample',
    status: 'imported',
    id: null,
};

function openImports(results: ImportResult[]) {
    const resolutions: unknown[] = [];
    let copied = false;

    mockIPC(
        (command, args) => {
            if (command === 'read_hosts')
                return { status: 'missing', revision: 'missing', createReason: null, blocks: [], diagnostics: [] };
            if (command === 'read_workspace') return { machines: [], groups: [] };
            if (command === 'read_keys')
                return {
                    revision: 'missing',
                    partial: false,
                    keys: copied
                        ? [
                              {
                                  path: '~/.ssh/work',
                                  kind: 'private',
                                  status: 'locked',
                                  algorithm: null,
                                  fingerprint: null,
                                  links: [],
                              },
                          ]
                        : [],
                };
            if (command === 'choose_key_import') return results;
            if (command === 'import_key') {
                resolutions.push(args);

                return { ...imported, status: resolutions.length === 1 ? 'reused' : 'changed' };
            }

            throw new Error(command);
        },
        { shouldMockEvents: true },
    );

    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/'] }));

    render(
        <Providers>
            <RouterProvider router={router} />
        </Providers>,
    );

    async function drop() {
        copied = true;

        await act(async () => {
            await emit('key-import', [
                imported,
                { ...imported, source: '/Downloads/bad', destination: null, status: 'invalid' },
            ]);
        });
    }

    return { user: userEvent.setup(), resolutions, drop };
}

it('shows mixed drop results in Hosts and refreshes only inventory during an edit', async () => {
    const { user, drop } = openImports([]);

    await user.click(await screen.findByRole('button', { name: 'New host' }));
    await user.type(screen.getByLabelText('Alias'), 'draft');
    await drop();

    expect(await screen.findByText('Not a valid private key.')).toBeDefined();
    expect(screen.getByText('/Downloads/bad')).toBeDefined();
    expect(screen.getByText('Copied to ~/.ssh.')).toBeDefined();
    expect(screen.getByDisplayValue('draft')).toBeDefined();

    await user.click(screen.getByRole('tab', { name: 'Keys' }));

    const panel = await screen.findByRole('tabpanel', { name: 'Keys' });

    expect(await within(panel).findByText('~/.ssh/work')).toBeDefined();
});

it('shows where files can be dropped only while files are over the window', async () => {
    openImports([]);
    await screen.findByRole('button', { name: 'New host' });

    const drag = (event: TauriEvent, paths: string[] = []) => act(() => emit(event, { paths }));

    await drag(TauriEvent.DRAG_ENTER);
    expect(screen.queryByText('Drop to import private keys')).toBeNull();

    for (const end of [TauriEvent.DRAG_LEAVE, TauriEvent.DRAG_DROP]) {
        await drag(TauriEvent.DRAG_ENTER, ['/Downloads/work']);
        expect(screen.getByText('Drop to import private keys')).toBeDefined();
        await drag(end);
        await waitFor(() => expect(screen.queryByText('Drop to import private keys')).toBeNull());
    }
});

it('resolves only selected conflicts by ID and never sends a source path or retries a changed key', async () => {
    const { user, resolutions } = openImports([
        { ...imported, status: 'duplicate', id: 'same' },
        { ...imported, status: 'collision', id: 'other', source: '/other/work' },
        { ...imported, status: 'collision', id: 'skip', source: '/skip/work' },
    ]);

    await user.click(await screen.findByRole('tab', { name: 'Keys' }));
    await user.click(await screen.findByRole('button', { name: 'Add keys' }));
    await user.click(await screen.findByRole('menuitem', { name: /^Import/, hidden: true }));
    await user.click(await screen.findByRole('button', { name: 'Reuse existing' }));
    await screen.findByText('Using the existing copy.');

    const skipped = screen.getByRole('group', { name: '/skip/work' });

    await user.click(within(skipped).getByRole('button', { name: 'Cancel' }));

    const input = screen.getByLabelText('New file name');

    await user.type(input, '../work{Enter}');
    expect(resolutions).toEqual([{ id: 'same', name: null }]);

    await user.clear(input);
    await user.type(input, 'other-key{Enter}');
    await screen.findByText('File changed. Choose it again.');
    expect(resolutions).toEqual([
        { id: 'same', name: null },
        { id: 'other', name: 'other-key' },
    ]);
    expect(screen.queryByLabelText('New file name')).toBeNull();
});

it('keeps the key search while an outside config change loads', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });

    let revision = 'one';
    let release = () => {};

    const keys = () => ({
        revision,
        partial: false,
        keys: [{ path: '~/.ssh/build-key', status: 'available', kind: 'private', links: [] }],
    });

    mockIPC(
        (command) => {
            if (command === 'read_workspace') return { machines: [], groups: [], keys: [] };

            if (command === 'read_keys' && revision === 'one') return keys();

            if (command === 'read_keys') return new Promise((resolve) => (release = () => resolve(keys())));

            return { revision, status: 'empty', diagnostics: [], blocks: [] };
        },
        { shouldMockEvents: true },
    );

    try {
        render(
            <Providers>
                <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/'] }))} />
            </Providers>,
        );

        fireEvent.click(await screen.findByRole('tab', { name: 'Keys' }));

        const search = await screen.findByRole('searchbox', { name: 'Search keys' });

        await userEvent.type(search, 'build');
        revision = 'two';
        await act(() => vi.advanceTimersByTimeAsync(5000));

        expect(search.isConnected).toBe(true);
        expect(screen.queryByText(/out of sync/)).toBeNull();
        await act(async () => release());
        expect(screen.getByDisplayValue('build')).toBe(search);
    } finally {
        vi.useRealTimers();
    }
});
