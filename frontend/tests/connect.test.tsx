// @vitest-environment-options { "userAgent": "Macintosh" }
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { emit } from '@tauri-apps/api/event';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type { ForwardStatus, ForwardTest, PingOutcome } from '@/app/connections/types';
import { sortHosts } from '@/app/hosts/list/sort';
import type { Forward, HostSort, Machine, Settings } from '@/app/workspace/types';
import { applyLanguage } from '@/core/locales';
import { Providers } from '@/core/providers';
import { createAppRouter } from '@/router';
import { settings, unused } from './ipc';

const file = '~/.ssh/config';
const postgres: Forward = {
    listenPort: 5432,
    targetHost: 'db.internal',
    targetPort: 5432,
    label: 'Reports DB',
    openToNetwork: false,
    favorite: false,
};

function machine(alias: string, facts: Partial<Machine> = {}): Machine {
    return {
        id: alias,
        alias,
        file,
        attached: true,
        description: '',
        icon: '',
        annotations: [],
        groups: [],
        ...unused,
        ...facts,
    };
}

type Handler = (args: Record<string, unknown>) => unknown;

/** Opens the app on hosts zeta, alpha and mid, in that config order. */
async function openApp(machines: Machine[], handlers: Record<string, Handler> = {}) {
    const calls: { command: string; args: Record<string, unknown> }[] = [];

    const base: Record<string, Handler> = {
        read_settings: () => settings,
        read_forwards: () => [],
        read_keys: () => ({ revision: 'rev', partial: false, keys: [] }),
        read_workspace: () => ({ machines, groups: [] }),
        read_hosts: () => ({
            revision: 'rev',
            status: 'ready',
            diagnostics: [],
            createReason: null,
            blocks: ['zeta', 'alpha', 'mid'].map((alias, index) => ({
                kind: 'host',
                file,
                line: index + 1,
                aliases: [alias],
                conditions: [],
                readOnly: null,
                settings: [],
            })),
        }),
        ...handlers,
    };

    mockIPC(
        (command, args) => {
            const input: Record<string, unknown> = { ...args };
            const handler = base[command];

            calls.push({ command, args: input });

            if (!handler) throw new Error(command);

            return handler(input);
        },
        { shouldMockEvents: true },
    );

    render(
        <Providers>
            <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/'] }))} />
        </Providers>,
    );

    await screen.findByRole('button', { name: 'zeta' });
    // The star needs the saved machines, which arrive after the hosts.
    await screen.findByRole('button', { name: /^(Add to|Remove from) favorites/ });

    return {
        user: userEvent.setup(),
        sent: (command: string) => calls.filter((call) => call.command === command).map(({ args }) => args),
    };
}

const none = () => ['zeta', 'alpha', 'mid'].map((alias) => machine(alias));

function order() {
    return within(screen.getByRole('table', { name: 'Search hosts' }))
        .getAllByRole('button')
        .map((row) => row.getAttribute('aria-label'));
}

afterEach(async () => {
    cleanup();
    // Listening stops asynchronously, and needs the mocks until then.
    await act(async () => {});
    clearMocks();
});

const rows = [
    { name: 'web10', favorite: false, lastConnected: null },
    { name: 'web2', favorite: true, lastConnected: 100 },
    { name: 'api', favorite: false, lastConnected: 300 },
    { name: 'db', favorite: true, lastConnected: null },
    { name: 'cache', favorite: false, lastConnected: 200 },
];

it.each<[HostSort, boolean, string]>([
    ['config', false, 'web2 db web10 api cache'],
    ['config', true, 'db web2 cache api web10'],
    ['name', false, 'db web2 api cache web10'],
    ['name', true, 'web2 db web10 cache api'],
    ['lastConnected', false, 'web2 db api cache web10'],
    ['lastConnected', true, 'web2 db cache api web10'],
])('sorts by %s (reversed: %s) with favorites first and never connected last', (hostSort, sortReversed, expected) => {
    const before = structuredClone(rows);

    expect(sortHosts(rows, { hostSort, sortReversed }).map(({ name }) => name)).toEqual(expected.split(' '));
    expect(rows).toEqual(before);
});

it('saves the chosen order and still sends the row of the file, not of the list', async () => {
    let saved: Settings = settings;

    const { user, sent } = await openApp(none(), {
        read_settings: () => saved,
        save_settings: ({ settings: next }) => (saved = Object.assign({}, saved, next)),
        ping_host: () => ({ reachable: 23 }),
    });

    expect(order()).toEqual(['zeta', 'alpha', 'mid']);
    await user.click(screen.getByRole('button', { name: 'Sort' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Name', hidden: true }));
    await waitFor(() => expect(order()).toEqual(['alpha', 'mid', 'zeta']));
    await waitFor(() => expect(screen.queryByRole('menu', { hidden: true })).toBeNull());
    expect(sent('save_settings')).toEqual([
        { settings: { terminal: 'warp', hostSort: 'name', sortReversed: false, theme: 'system', language: null } },
    ]);

    await user.click(screen.getByRole('button', { name: 'alpha' }));
    await user.click(screen.getByRole('button', { name: 'Ping' }));
    expect(await screen.findByText('Reachable in 23 ms')).toBeDefined();
    expect(sent('ping_host')).toEqual([{ revision: 'rev', row: 1 }]);
});

it('explains why a host could not be pinged', async () => {
    const outcome: PingOutcome = 'proxied';
    const { user } = await openApp(none(), { ping_host: () => outcome });

    await user.click(screen.getByRole('button', { name: 'Ping' }));
    expect(await screen.findByText(/connects through another server/)).toBeDefined();
});

it('moves a favorite to the top from its header and its menu, and keeps the open host open', async () => {
    let machines = none();

    const { user, sent } = await openApp(machines, {
        set_favorite: ({ ids, favorite }) => {
            const chosen = Array.isArray(ids) ? ids : [];

            machines = machines.map((item) =>
                chosen.includes(item.id) ? { ...item, favorite: favorite === true } : item,
            );

            return { machines, groups: [] };
        },
    });

    await user.click(screen.getByRole('button', { name: 'mid' }));
    await user.click(screen.getByRole('button', { name: 'Add to favorites' }));
    await waitFor(() => expect(order()).toEqual(['mid', 'zeta', 'alpha']));
    expect(screen.getByRole('button', { name: 'mid' }).getAttribute('aria-description')).toContain('Favorite');

    fireEvent.contextMenu(screen.getByRole('button', { name: 'alpha' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Add to favorites', hidden: true }));
    await waitFor(() => expect(order()).toEqual(['alpha', 'mid', 'zeta']));
    expect(sent('set_favorite')).toEqual([
        { revision: 'rev', ids: ['mid'], favorite: true },
        { revision: 'rev', ids: ['alpha'], favorite: true },
    ]);
    expect(screen.getByRole('region', { name: 'mid' })).toBeDefined();
});

it('keeps a host open when removing its star moves it down the list', async () => {
    const machines = [machine('zeta'), machine('alpha'), machine('mid', { favorite: true })];

    const { user } = await openApp(machines, { set_favorite: () => ({ machines: none(), groups: [] }) });

    expect(order()).toEqual(['mid', 'zeta', 'alpha']);
    await user.click(screen.getByRole('button', { name: 'Remove from favorites' }));
    await waitFor(() => expect(order()).toEqual(['zeta', 'alpha', 'mid']));
    expect(screen.getByRole('region', { name: 'mid' })).toBeDefined();
});

it('opens Settings to choose a terminal when Connect has none, then connects', async () => {
    let saved: Settings = { ...settings, terminal: null };

    const { user, sent } = await openApp(none(), {
        read_settings: () => saved,
        save_settings: ({ settings: next }) => (saved = Object.assign({}, saved, next)),
        connect_hosts: () => {
            if (!saved.terminal) return Promise.reject('noTerminal');

            return { machines: [machine('zeta', { lastConnected: 1 }), machine('alpha'), machine('mid')], groups: [] };
        },
    });

    await user.click(screen.getByRole('button', { name: 'Connect' }));

    const dialog = await screen.findByRole('dialog', { name: 'Settings' });

    expect(within(within(dialog).getByRole('radiogroup', { name: 'Terminal' })).getAllByRole('radio')).toHaveLength(2);
    await user.click(within(dialog).getByRole('radio', { name: 'Warp' }));
    await waitFor(() => expect(within(dialog).getByRole('radio', { name: 'Warp' })).toHaveProperty('checked', true));
    expect(sent('save_settings')).toEqual([
        { settings: { terminal: 'warp', hostSort: 'config', sortReversed: false, theme: 'system', language: null } },
    ]);
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.click(screen.getByRole('button', { name: 'Connect' }));
    await waitFor(() => expect(sent('connect_hosts')).toHaveLength(2));
    expect(sent('connect_hosts')[1]).toEqual({ revision: 'rev', ids: ['zeta'] });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
});

it('changes the appearance without losing the other settings', async () => {
    let saved: Settings = settings;

    const { user, sent } = await openApp(none(), {
        read_settings: () => saved,
        save_settings: ({ settings: next }) => (saved = Object.assign({}, saved, next)),
    });

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(await screen.findByRole('radio', { name: 'System' })).toHaveProperty('checked', true);
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Dark' })).toHaveProperty('checked', true));
    expect(sent('save_settings')).toEqual([
        { settings: { terminal: 'warp', hostSort: 'config', sortReversed: false, theme: 'dark', language: null } },
    ]);
});

it('welcomes a new user in Settings once, even when nothing is chosen', async () => {
    let saved: Settings = { ...settings, firstStart: true };

    const { user, sent } = await openApp(none(), {
        read_settings: () => saved,
        save_settings: ({ settings: next }) => (saved = Object.assign({}, saved, next, { firstStart: false })),
    });

    const dialog = await screen.findByRole('dialog', { name: 'Welcome to sshoji' });

    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(sent('save_settings')).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(await screen.findByRole('dialog', { name: 'Settings' })).toBeDefined();
});

it('changes the language of the open window', async () => {
    let saved: Settings = { ...settings, firstStart: true };

    const { user, sent } = await openApp(none(), {
        read_settings: () => saved,
        save_settings: ({ settings: next }) => (saved = Object.assign({}, saved, next, { firstStart: false })),
    });

    try {
        await user.click(await screen.findByRole('radio', { name: 'Español' }));
        expect(await screen.findByRole('dialog', { name: 'Te damos la bienvenida a sshoji' })).toBeDefined();
        expect(document.documentElement.lang).toBe('es');
        expect(sent('save_settings')).toMatchObject([{ settings: { language: 'es', theme: 'system' } }]);
    } finally {
        await act(() => applyLanguage('en'));
    }
});

it('names the host when its menu cannot connect because the terminal is gone', async () => {
    const { user } = await openApp(none(), { connect_hosts: () => Promise.reject('terminalMissing') });

    fireEvent.contextMenu(screen.getByRole('button', { name: 'alpha' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Connect', hidden: true }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/alpha.*not installed/);
});

it('hides the connection buttons while the host has unsaved changes', async () => {
    const { user } = await openApp(none());

    await user.type(screen.getByLabelText('Destination'), 'server.example');
    expect(screen.queryByRole('button', { name: 'Connect' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ping' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add port forward' }).matches(':disabled')).toBe(true);
});

it('adds a port forward and names the host that already has the port', async () => {
    const machines = [machine('zeta'), machine('alpha', { forwards: [postgres] }), machine('mid')];
    const added: Forward = {
        listenPort: 5433,
        targetHost: 'localhost',
        targetPort: 5432,
        label: 'Local',
        openToNetwork: true,
        favorite: false,
    };

    const { user, sent } = await openApp(machines, {
        save_forward: () => ({ machines: [{ ...machines[0], forwards: [added] }, ...machines.slice(1)], groups: [] }),
    });

    await user.click(screen.getByRole('button', { name: 'Add port forward' }));

    const dialog = await screen.findByRole('dialog', { name: 'Add port forward' });
    const listen = within(dialog).getByLabelText('Port on this Mac');

    expect(within(dialog).getByLabelText('Host the server connects to')).toHaveProperty('value', 'localhost');
    const open = within(dialog).getByRole('switch', { name: 'Allow other devices to connect' });
    expect(open.getAttribute('aria-checked')).toBe('false');
    await user.click(open);
    await user.type(listen, '80');
    await user.type(within(dialog).getByLabelText('Port on that host'), '5432');
    await user.type(within(dialog).getByLabelText('Label'), ' Local ');
    await user.click(within(dialog).getByRole('button', { name: /Save port forward/ }));
    expect(await within(dialog).findByText('Enter a port from 1024 to 65535.')).toBeDefined();

    await user.clear(listen);
    await user.type(listen, '5432');
    expect(within(dialog).getByText('Port 5432 is already saved for alpha.')).toBeDefined();
    expect(within(dialog).getByRole('button', { name: /Save port forward/ })).toHaveProperty('disabled', true);
    expect(sent('save_forward')).toEqual([]);

    await user.clear(listen);
    await user.type(listen, '5433');
    await user.click(within(dialog).getByRole('button', { name: /Save port forward/ }));

    const here = (await screen.findByText('0.0.0.0:5433')).parentElement!;
    const there = screen.getByText('localhost:5432').parentElement!;

    expect(within(here).getByRole('img', { name: 'On this Mac, open to other devices' })).toBeDefined();
    expect(within(there).getByRole('img', { name: 'From the server' })).toBeDefined();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.hover(here);
    expect(await screen.findByText('On this Mac, open to other devices')).toBeDefined();
    await user.hover(there);
    expect(await screen.findByText('From the server')).toBeDefined();
    expect(sent('save_forward')).toEqual([
        { revision: 'rev', id: 'zeta', previousPort: null, ...added, favorite: undefined },
    ]);
});

it('edits a port forward by its old port and removes it', async () => {
    const machines = [machine('zeta', { forwards: [postgres] }), machine('alpha'), machine('mid')];
    const moved = { ...postgres, listenPort: 6000 };

    const { user, sent } = await openApp(machines, {
        save_forward: () => ({ machines: [{ ...machines[0], forwards: [moved] }, ...machines.slice(1)], groups: [] }),
        delete_forward: () => ({ machines: none(), groups: [] }),
    });

    await user.click(screen.getByRole('button', { name: 'Edit port forward 5432' }));

    const dialog = await screen.findByRole('dialog');
    const listen = within(dialog).getByLabelText('Port on this Mac');

    // Its own port is not a duplicate.
    expect(within(dialog).queryByRole('alert')).toBeNull();
    await user.clear(listen);
    await user.type(listen, '6000');
    await user.click(within(dialog).getByRole('button', { name: /Save port forward/ }));
    await user.click(await screen.findByRole('button', { name: 'Remove port forward 6000' }));
    await waitFor(() => expect(screen.queryByText(/localhost:6000/)).toBeNull());
    expect(sent('save_forward')).toEqual([
        { revision: 'rev', id: 'zeta', previousPort: 5432, ...moved, favorite: undefined },
    ]);
    expect(sent('delete_forward')).toEqual([{ revision: 'rev', id: 'zeta', listenPort: 6000 }]);
});

it('follows a port forward from off to running, marks its host and shows why it failed', async () => {
    const machines = [machine('zeta', { forwards: [postgres] }), machine('alpha'), machine('mid')];
    const report = (status: ForwardStatus) => act(() => emit('forwards-changed', [status]));

    const { user, sent } = await openApp(machines, { start_forward: () => null, stop_forward: () => null });
    const toggle = screen.getByRole('switch', { name: 'Port forward 5432' });
    const description = () => screen.getByRole('button', { name: 'zeta' }).getAttribute('aria-description');

    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('img', { name: 'Not connected' }).dataset.state).toBe('off');
    await user.click(toggle);
    expect(sent('start_forward')).toEqual([{ revision: 'rev', listenPort: 5432 }]);

    await report({ listenPort: 5432, state: 'starting', reason: null });
    expect((await screen.findByRole('img', { name: 'Connecting to the server…' })).dataset.state).toBe('starting');
    expect(description()).not.toContain('Port forward on');

    await report({ listenPort: 5432, state: 'running', reason: null });
    await waitFor(() => expect(description()).toContain('Port forward on'));
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    const dot = screen.getByRole('img', { name: /^Connected/ });

    expect(dot.dataset.state).toBe('running');
    await user.hover(dot);
    expect(await screen.findByText('Connected. The port is open on this Mac.')).toBeDefined();

    await report({ listenPort: 5432, state: 'failed', reason: 'portInUse' });
    expect((await screen.findByRole('alert')).textContent).toMatch(/Another app/);
    expect(screen.getByRole('img', { name: /Another app/ }).dataset.state).toBe('failed');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(description()).not.toContain('Port forward on');
});

it('tests a private name from the server without turning the forward on, and forgets the result after an edit', async () => {
    const machines = [machine('zeta', { forwards: [postgres] }), machine('alpha'), machine('mid')];
    const moved = { ...postgres, targetHost: 'reports.internal' };
    let outcome: ForwardTest = 'unknownName';

    const { user, sent } = await openApp(machines, {
        test_forward: () => outcome,
        save_forward: () => ({ machines: [{ ...machines[0], forwards: [moved] }, ...machines.slice(1)], groups: [] }),
    });

    const button = () => screen.getByRole('button', { name: 'Test port forward 5432' });

    await user.click(button());
    expect(await screen.findByText(/The server cannot find the name db\.internal\./)).toBeDefined();

    outcome = 'success';
    await user.click(button());
    expect(await screen.findByText('The server can reach db.internal:5432.')).toBeDefined();
    expect(sent('test_forward')).toEqual(Array(2).fill({ revision: 'rev', listenPort: 5432 }));
    expect(sent('start_forward')).toEqual([]);
    expect(button().dataset.result).toBe('success');

    await user.click(screen.getByRole('button', { name: 'Edit port forward 5432' }));

    const dialog = await screen.findByRole('dialog');
    const host = within(dialog).getByLabelText('Host the server connects to');

    await user.clear(host);
    await user.type(host, 'reports.internal');
    await user.click(within(dialog).getByRole('button', { name: /Save port forward/ }));
    expect(await screen.findByText('reports.internal:5432')).toBeDefined();
    expect(button().dataset.result).toBe('test');
});

// jsdom treats popovers as hidden even when they are open.
const inList = (name: string) => ({ name, hidden: true });
const openList = () => screen.findByRole('dialog', { hidden: true });
const listClosed = () => waitFor(() => expect(screen.queryByRole('dialog', { hidden: true })).toBeNull());

it('lists every forward from any screen and turns one off without moving it', async () => {
    const at = (listenPort: number, favorite = false) => ({ ...postgres, listenPort, label: '', favorite });

    const machines = [
        machine('zeta', { forwards: [at(5001, true), at(5002)] }),
        machine('alpha', { forwards: [at(5003), at(5004)] }),
        machine('mid'),
        machine('gone', { attached: false, forwards: [at(5005)] }),
    ];

    const { user, sent } = await openApp(machines, {
        read_forwards: () => [
            { listenPort: 5002, state: 'running', reason: null },
            { listenPort: 5003, state: 'failed', reason: 'portInUse' },
        ],
        start_forward: () => null,
        stop_forward: () => null,
    });

    const sections = (list: HTMLElement) =>
        within(list)
            .getAllByRole('region', { hidden: true })
            .map((section) => [
                section.getAttribute('aria-label'),
                ...within(section)
                    .queryAllByRole('switch', { hidden: true })
                    .map((toggle) => Number(toggle.getAttribute('aria-label')?.slice(-4))),
            ]);

    await user.click(screen.getByRole('tab', { name: 'Keys' }));
    await user.click(await screen.findByRole('button', { name: 'Port forwards on: 1' }));

    const list = await openList();
    const before = [
        ['Favorites', 5001],
        ['Also on', 5002, 5003],
        ['Others', 5004],
    ];

    expect(sections(list)).toEqual(before);
    await user.click(within(list).getByRole('switch', inList('Port forward 5001')));
    await user.click(within(list).getByRole('switch', inList('Port forward 5002')));
    expect(sent('start_forward')).toEqual([{ revision: 'rev', listenPort: 5001 }]);
    expect(sent('stop_forward')).toEqual([{ listenPort: 5002 }]);

    await act(() => emit('forwards-changed', []));
    await screen.findByRole('button', { name: 'Port forwards' });
    expect(sections(list)).toEqual(before);

    await user.keyboard('{Escape}');
    await listClosed();
    await user.click(screen.getByRole('button', { name: 'Port forwards' }));
    expect(sections(await openList())).toEqual([
        ['Favorites', 5001],
        ['Others', 5002, 5003, 5004],
    ]);
});

it('stars a port forward and goes to its host from the list', async () => {
    const machines = [machine('zeta'), machine('alpha', { forwards: [postgres] }), machine('mid')];
    const starred = { ...machines[1], forwards: [{ ...postgres, favorite: true }] };

    const { user, sent } = await openApp(machines, {
        set_forward_favorite: () => ({ machines: [machines[0], starred, machines[2]], groups: [] }),
    });

    await user.click(screen.getByRole('tab', { name: 'Keys' }));
    await user.click(await screen.findByRole('button', { name: 'Port forwards' }));

    const list = await openList();

    expect(within(list).getByText('Star a port forward to keep it here.')).toBeDefined();
    await user.click(within(list).getByRole('button', inList('Add port forward 5432 to favorites')));
    await within(list).findByRole('button', inList('Remove port forward 5432 from favorites'));
    expect(sent('set_forward_favorite')).toEqual([{ revision: 'rev', listenPort: 5432, favorite: true }]);

    await user.click(within(list).getByRole('button', inList('alpha')));
    await listClosed();
    expect(await screen.findByRole('region', { name: 'Port forwards: alpha' })).toBeDefined();
});

it('stops a running port forward and shows a start that was refused', async () => {
    const machines = [machine('zeta', { forwards: [postgres] }), machine('alpha'), machine('mid')];
    const stop = vi.fn(() => null);

    const { user } = await openApp(machines, {
        read_forwards: () => [{ listenPort: 5432, state: 'running', reason: null }],
        stop_forward: stop,
        start_forward: () => Promise.reject('stale'),
    });

    const toggle = screen.getByRole('switch', { name: 'Port forward 5432' });

    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
    await user.click(toggle);
    expect(stop).toHaveBeenCalledWith({ listenPort: 5432 });

    await act(() => emit('forwards-changed', []));
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('false'));
    await user.click(toggle);
    expect((await screen.findByRole('alert')).textContent).toMatch(/configuration changed/);
});
