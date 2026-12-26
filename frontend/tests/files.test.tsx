// @vitest-environment-options { "userAgent": "Macintosh" }
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { fileIcon } from '@/app/files/file-types';
import { formatSize, outermost, pathSteps } from '@/app/files/rules';
import { Files } from '@/app/files/template';
import type { FileEntry } from '@/app/files/types';
import type { HostReport } from '@/app/hosts/types';
import type { KeyMappings } from '@/app/workspace/overview/use-workspace';
import { Providers } from '@/core/providers';

afterEach(() => {
    cleanup();
    clearMocks();
});

const file = '~/.ssh/config';

const host = (alias: string, line: number) => ({
    kind: 'host' as const,
    file,
    line,
    aliases: [alias],
    settings: [],
    conditions: [],
    readOnly: null,
});

const report: HostReport = {
    revision: 'rev',
    status: 'ready',
    diagnostics: [],
    createReason: null,
    blocks: [host('*', 1), host('web', 3), host('db', 5)],
};

const entry = (name: string, folder = false): FileEntry => ({
    name,
    kind: folder ? 'folder' : 'file',
    folder,
    size: 1200,
    modified: 1_700_000_000,
    permissions: 'rw-r--r--',
    target: null,
});

const listings: Record<string, FileEntry[]> = {
    'mac:/Users/me': [entry('Documents', true), entry('notes.txt'), entry('photo.png')],
    'mac:/Users/me/Documents': [entry('report.csv')],
    'web:/home/web': [entry('site', true), entry('notes.txt')],
    'web:/home/web/site': [],
};

type Handler = (args: Record<string, unknown>) => unknown;

function openFiles(handlers: Record<string, Handler> = {}) {
    const calls: [string, Record<string, unknown>][] = [];

    const refreshKeys = vi.fn();

    const defaults: Record<string, Handler> = {
        open_location: ({ place }) =>
            JSON.stringify(place).includes('local')
                ? { id: 'mac', home: '/Users/me' }
                : { id: 'web', home: '/home/web' },
        list_folder: ({ id, path }) => ({ path, entries: listings[`${String(id)}:${String(path)}`] ?? [] }),
        copy_items: () => ({ status: 'done', copied: 1, skipped: 0 }),
        ...handlers,
    };

    mockIPC((command, args) => {
        const input = JSON.parse(JSON.stringify(args ?? {}));

        calls.push([command, input]);

        return defaults[command]?.(input);
    });

    render(
        <Providers>
            <Files report={report} mappings={new Map()} workspace={null} refreshKeys={refreshKeys} />
        </Providers>,
    );

    return {
        user: userEvent.setup(),
        sent: (command: string) => calls.filter(([name]) => name === command),
        refreshKeys,
    };
}

/** The buttons below the list have the same names as the menu items. */
const inMenu = { selector: '[role="menuitem"], [role="menuitem"] *' };

async function connect(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Choose a host' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'web' }));

    return screen.findByRole('tree', { name: 'Files on web' });
}

it('never offers the place that the other side already shows', async () => {
    const { user } = openFiles();

    await screen.findByRole('treeitem', { name: 'notes.txt' });
    await user.click(screen.getByRole('button', { name: 'Choose a host' }));

    const choices = () =>
        within(screen.getByRole('dialog'))
            .getAllByRole('button')
            .map((button) => button.textContent);

    expect(choices()).toEqual(expect.arrayContaining(['web', 'db']));
    expect(choices()).not.toContain('This Mac');
    expect(choices()).not.toContain('*');

    await user.click(screen.getByRole('button', { name: 'web' }));
    await screen.findByRole('tree', { name: 'Files on web' });
    await user.click(screen.getByRole('button', { name: /Showing This Mac/ }));
    expect(choices()).toEqual(expect.arrayContaining(['This Mac', 'db']));
    expect(choices()).not.toContain('web');
});

it('reads a folder when it is opened, in place or as the new top', async () => {
    const { user, sent } = openFiles();
    const folder = await screen.findByRole('treeitem', { name: 'Documents' });

    expect(sent('list_folder')).toHaveLength(1);
    act(() => folder.focus());
    await user.keyboard('{ArrowRight}');
    expect((await screen.findByRole('treeitem', { name: 'report.csv' })).getAttribute('aria-level')).toBe('2');

    await user.keyboard('{ArrowLeft}');
    expect(screen.queryByRole('treeitem', { name: 'report.csv' })).toBeNull();

    await user.dblClick(screen.getByRole('treeitem', { name: 'Documents' }));
    expect((await screen.findByRole('treeitem', { name: 'report.csv' })).getAttribute('aria-level')).toBe('1');

    await user.click(screen.getByRole('button', { name: 'me' }));
    expect(await screen.findByRole('treeitem', { name: 'photo.png' })).toBeDefined();
});

it('copies dragged files into the folder they are dropped on', async () => {
    const { user, sent } = openFiles();
    const remote = await connect(user);
    const site = await within(remote).findByRole('treeitem', { name: 'site' });
    const local = screen.getByRole('tree', { name: 'Files on This Mac' });
    const notes = within(local).getByRole('treeitem', { name: 'notes.txt' });
    const photo = within(local).getByRole('treeitem', { name: 'photo.png' });
    const under = vi.fn<() => Element>(() => local);

    document.elementFromPoint = under;

    async function drag() {
        fireEvent.pointerDown(photo, { pointerId: 1, button: 0, clientX: 0, clientY: 0 });
        fireEvent.pointerMove(photo, { pointerId: 1, clientX: 50, clientY: 50 });
        await act(async () => {
            fireEvent.pointerUp(photo, { pointerId: 1, clientX: 50, clientY: 50 });
        });
    }

    await user.click(notes);
    await user.keyboard('{Shift>}');
    await user.click(photo);
    await user.keyboard('{/Shift}');

    await drag();
    expect(sent('copy_items')).toEqual([]);

    under.mockReturnValue(site);
    await drag();
    expect(sent('copy_items')[0][1]).toMatchObject({
        from: 'mac',
        paths: ['/Users/me/notes.txt', '/Users/me/photo.png'],
        to: 'web',
        folder: '/home/web/site',
        existing: 'ask',
    });
    expect(await screen.findByText('Items copied: 1')).toBeDefined();
});

it('asks before touching existing files, and repeats the copy with the answer', async () => {
    const { user, sent } = openFiles({
        copy_items: ({ existing }) =>
            existing === 'ask'
                ? { status: 'ask', names: ['notes.txt'], ssh: false }
                : { status: 'done', copied: 1, skipped: 0 },
    });

    await connect(user);

    const local = screen.getByRole('tree', { name: 'Files on This Mac' });

    await user.click(within(local).getByRole('treeitem', { name: 'notes.txt' }));
    await user.click(screen.getByRole('button', { name: 'Copy the selection from This Mac to web' }));

    const dialog = await screen.findByRole('dialog', { name: 'Some items already exist' });

    expect(within(dialog).getByText('notes.txt')).toBeDefined();
    await user.click(within(dialog).getByRole('button', { name: 'Keep both' }));
    expect(await screen.findByText('Items copied: 1')).toBeDefined();
    expect(sent('copy_items').map(([, { existing }]) => existing)).toEqual(['ask', 'keepBoth']);
});

it('stops a running copy and waits for the native side to finish', async () => {
    let finish = (_: unknown) => {};
    const { user, sent } = openFiles({ copy_items: () => new Promise((resolve) => (finish = resolve)) });

    await connect(user);

    const local = screen.getByRole('tree', { name: 'Files on This Mac' });

    await user.click(within(local).getByRole('treeitem', { name: 'photo.png' }));
    await user.click(screen.getByRole('button', { name: 'Copy the selection from This Mac to web' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel copy' }));
    expect(sent('cancel_copy')[0][1].id).toBe(sent('copy_items')[0][1].id);
    expect(screen.getByRole('button', { name: 'Cancel copy' }).hasAttribute('disabled')).toBe(true);

    await act(async () => finish({ status: 'cancelled' }));
    expect(await screen.findByText(/Copy cancelled/)).toBeDefined();
});

it('keeps a pane that moved to another host during a copy', async () => {
    let finish = (_: unknown) => {};

    const { user, sent } = openFiles({
        open_location: ({ place }) => {
            const target = JSON.stringify(place);

            if (target.includes('local')) return { id: 'mac', home: '/Users/me' };

            return target.includes('"row":2') ? { id: 'db', home: '/home/db' } : { id: 'web', home: '/home/web' };
        },
        list_folder: ({ id, path }) =>
            sent('close_location').some(([, args]) => args.id === id)
                ? Promise.reject('closed')
                : { path, entries: listings[`${String(id)}:${String(path)}`] ?? [] },
        copy_items: () => new Promise((resolve) => (finish = resolve)),
    });

    await connect(user);

    const local = screen.getByRole('tree', { name: 'Files on This Mac' });

    await user.click(within(local).getByRole('treeitem', { name: 'photo.png' }));
    await user.click(screen.getByRole('button', { name: 'Copy the selection from This Mac to web' }));
    await user.click(screen.getByRole('button', { name: /Showing web/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'db' }));
    await screen.findByRole('tree', { name: 'Files on db' });
    await act(async () => finish({ status: 'done', copied: 1, skipped: 0 }));
    expect(await screen.findByText('Items copied: 1')).toBeDefined();
    expect(screen.getByRole('tree', { name: 'Files on db' })).toBeDefined();
    expect(screen.queryByText(/was lost/)).toBeNull();
});

it('shows the copied file in a folder opened while the copy ran', async () => {
    let finish = (_: unknown) => {};
    let copied = false;

    const { user } = openFiles({
        list_folder: ({ id, path }) =>
            copied && path === '/home/web/site'
                ? { path, entries: [entry('photo.png')] }
                : { path, entries: listings[`${String(id)}:${String(path)}`] ?? [] },
        copy_items: () => new Promise((resolve) => (finish = resolve)),
    });

    const remote = await connect(user);
    const local = screen.getByRole('tree', { name: 'Files on This Mac' });
    const site = await within(remote).findByRole('treeitem', { name: 'site' });

    await user.click(within(local).getByRole('treeitem', { name: 'photo.png' }));
    await user.click(screen.getByRole('button', { name: 'Copy the selection from This Mac to web' }));
    act(() => site.focus());
    await user.keyboard('{ArrowRight}');
    await screen.findByText('This folder is empty.');
    copied = true;
    await act(async () => finish({ status: 'done', copied: 1, skipped: 0 }));
    expect(await within(remote).findByRole('treeitem', { name: 'photo.png' })).toBeDefined();
});

it('offers to reconnect when a connection drops, back in the same folder', async () => {
    let lost = false;

    const { user } = openFiles({
        list_folder: ({ id, path }) => {
            if (lost && id === 'web') return Promise.reject('closed');

            return { path, entries: listings[`${String(id)}:${String(path)}`] ?? [] };
        },
    });

    const remote = await connect(user);

    await user.dblClick(await within(remote).findByRole('treeitem', { name: 'site' }));
    expect(await screen.findByText('This folder is empty.')).toBeDefined();
    lost = true;
    await user.click(screen.getByRole('button', { name: 'Reload' }));
    expect(await screen.findByText('The connection to web was lost.')).toBeDefined();
    lost = false;
    await user.click(screen.getByRole('button', { name: 'Reconnect' }));
    expect(await screen.findByText('This folder is empty.')).toBeDefined();
});

function twoKeys(): KeyMappings {
    const block = report.blocks[1];
    const link = { row: 1, alias: 'web', origin: 'explicit' as const };

    return new Map([
        [
            block,
            ['~/.ssh/one', '~/.ssh/two'].map((path) => ({
                key: {
                    path,
                    status: 'available' as const,
                    kind: 'private' as const,
                    algorithm: null,
                    fingerprint: null,
                    links: [],
                },
                link: { ...link, declared: path },
            })),
        ],
    ]);
}

it('lets the user choose which of several keys to connect with', async () => {
    const mappings = twoKeys();
    const opened: unknown[] = [];

    mockIPC((command, args) => {
        const { place, path } = JSON.parse(JSON.stringify(args ?? {}));

        if (command === 'list_folder') return { path, entries: [] };

        if (place?.kind === 'local') return { id: 'mac', home: '/Users/me' };

        opened.push(place);

        return place?.path ? { id: 'web', home: '/home/web' } : Promise.reject('multipleIdentities');
    });

    render(
        <Providers>
            <Files report={report} mappings={mappings} workspace={null} refreshKeys={() => {}} />
        </Providers>,
    );

    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Choose a host' }));
    await user.click(screen.getByRole('button', { name: 'web' }));
    await user.click(await screen.findByRole('button', { name: 'two' }));
    expect(await screen.findByRole('tree', { name: 'Files on web' })).toBeDefined();
    expect(opened).toEqual([
        { kind: 'host', revision: 'rev', row: 1, path: null },
        { kind: 'host', revision: 'rev', row: 1, path: '~/.ssh/two' },
    ]);
});

it('trusts a new server and then opens it', async () => {
    const unknownHost = { address: 'web', algorithm: 'ssh-ed25519', fingerprint: 'SHA256:abc' };
    let known = false;

    mockIPC((command, args) => {
        const { place, path, fingerprint } = JSON.parse(JSON.stringify(args ?? {}));

        if (command === 'list_folder') return { path, entries: [] };

        if (place?.kind === 'local') return { id: 'mac', home: '/Users/me' };

        if (command === 'trust_server') {
            known = fingerprint === 'SHA256:abc';

            return null;
        }

        return known ? { id: 'web', home: '/home/web' } : Promise.reject({ unknownHost });
    });

    render(
        <Providers>
            <Files report={report} mappings={new Map()} workspace={null} refreshKeys={() => {}} />
        </Providers>,
    );

    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Choose a host' }));
    await user.click(screen.getByRole('button', { name: 'web' }));
    await user.click(await screen.findByRole('button', { name: 'Review server key' }));
    expect(await screen.findByText('SHA256:abc')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Trust server' }));
    expect(await screen.findByRole('tree', { name: 'Files on web' })).toBeDefined();
});

it('replaces a changed server key and then opens it', async () => {
    const key = { address: 'web', algorithm: 'ssh-ed25519', fingerprint: 'SHA256:new' };
    const changedHostKey = { ...key, saved: [{ ...key, fingerprint: 'SHA256:old' }] };
    let replaced = false;

    mockIPC((command, args) => {
        const { place, path, fingerprint } = JSON.parse(JSON.stringify(args ?? {}));

        if (command === 'list_folder') return { path, entries: [] };

        if (place?.kind === 'local') return { id: 'mac', home: '/Users/me' };

        if (command === 'replace_server_key') {
            replaced = fingerprint === 'SHA256:new';

            return null;
        }

        return replaced ? { id: 'web', home: '/home/web' } : Promise.reject({ changedHostKey });
    });

    render(
        <Providers>
            <Files report={report} mappings={new Map()} workspace={null} refreshKeys={() => {}} />
        </Providers>,
    );

    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Choose a host' }));
    await user.click(screen.getByRole('button', { name: 'web' }));
    await user.click(await screen.findByRole('button', { name: 'Review server key' }));
    expect(await screen.findByText('SHA256:old')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Replace key' }));
    expect(await screen.findByRole('tree', { name: 'Files on web' })).toBeDefined();
});

it('tries the chosen key again and lets the user choose another one', async () => {
    const opened: unknown[] = [];

    mockIPC((command, args) => {
        const { place, path } = JSON.parse(JSON.stringify(args ?? {}));

        if (command === 'list_folder') return { path, entries: [] };

        if (place?.kind === 'local') return { id: 'mac', home: '/Users/me' };

        opened.push(place.path);

        return Promise.reject(place.path ? 'unreachable' : 'multipleIdentities');
    });

    render(
        <Providers>
            <Files report={report} mappings={twoKeys()} workspace={null} refreshKeys={() => {}} />
        </Providers>,
    );

    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Choose a host' }));
    await user.click(screen.getByRole('button', { name: 'web' }));
    await user.click(await screen.findByRole('button', { name: 'two' }));
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    await user.click(await screen.findByRole('button', { name: 'Choose another key' }));
    expect(await screen.findByRole('button', { name: 'one' })).toBeDefined();
    expect(opened).toEqual([null, '~/.ssh/two', '~/.ssh/two', null]);
});

it('asks for the passphrase of the chosen key and opens the host with that key', async () => {
    const mappings = twoKeys();
    const opened: unknown[] = [];
    let locked = true;

    mockIPC((command, args) => {
        const { place, path, passphrase } = JSON.parse(JSON.stringify(args ?? {}));

        if (command === 'list_folder') return { path, entries: [] };

        if (place?.kind === 'local') return { id: 'mac', home: '/Users/me' };

        if (command === 'unlock_key') {
            locked = passphrase !== 'right';

            return null;
        }

        opened.push(place.path);

        if (!place.path) return Promise.reject('multipleIdentities');

        return locked ? Promise.reject({ lockedIdentity: place.path }) : { id: 'web', home: '/home/web' };
    });

    render(
        <Providers>
            <Files report={report} mappings={mappings} workspace={null} refreshKeys={() => {}} />
        </Providers>,
    );

    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Choose a host' }));
    await user.click(screen.getByRole('button', { name: 'web' }));
    await user.click(await screen.findByRole('button', { name: 'two' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Enter passphrase' }));
    await user.type(await screen.findByLabelText('Passphrase'), 'right{Enter}');
    expect(await screen.findByRole('tree', { name: 'Files on web' })).toBeDefined();
    expect(opened).toEqual([null, '~/.ssh/two', '~/.ssh/two']);
});

it('leaves out items inside a chosen folder, and formats paths and sizes', () => {
    expect(outermost(['/a', '/a/b', '/ab'])).toEqual(['/a', '/ab']);
    expect(pathSteps('/home/web').map(({ path }) => path)).toEqual(['/', '/home', '/home/web']);
    expect(formatSize(0, 'en')).toBe('0 bytes');
    expect(formatSize(1_500_000, 'en')).toBe('1.5 MB');
});

it('warns before a copy changes the SSH folder on this device', async () => {
    const { user, sent } = openFiles({
        copy_items: ({ existing }) =>
            existing === 'ask' ? { status: 'ask', names: [], ssh: true } : { status: 'done', copied: 1, skipped: 0 },
    });

    const remote = await connect(user);
    const copyBack = { name: 'Copy the selection from web to This Mac' };

    await user.click(await within(remote).findByRole('treeitem', { name: 'notes.txt' }));
    await user.click(screen.getByRole('button', copyBack));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(sent('copy_items')).toHaveLength(1);

    await user.click(screen.getByRole('button', copyBack));

    const dialog = await screen.findByRole('dialog', { name: 'Copy into your SSH folder?' });

    expect(within(dialog).queryByRole('button', { name: 'Replace' })).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Copy' }));
    expect(await screen.findByText('Items copied: 1')).toBeDefined();
    expect(sent('copy_items').at(-1)?.[1].existing).toBe('keepBoth');
});

it('acts on the row or folder under a right-click', async () => {
    const { user, sent } = openFiles({
        reveal_item: ({ path }) => {
            if (path === '/Users/me') throw 'notFound';
        },
    });

    const remote = await connect(user);
    const local = screen.getByRole('tree', { name: 'Files on This Mac' });

    await user.click(within(local).getByRole('treeitem', { name: 'notes.txt' }));
    fireEvent.contextMenu(within(local).getByRole('treeitem', { name: 'photo.png' }));
    await user.click(await screen.findByText('Show in Finder'));
    expect(sent('reveal_item').at(-1)?.[1]).toEqual({ id: 'mac', path: '/Users/me/photo.png' });

    fireEvent.contextMenu(within(local).getByRole('treeitem', { name: 'photo.png' }));
    await user.click(await screen.findByText('Copy to web'));
    expect(sent('copy_items')[0][1].paths).toEqual(['/Users/me/photo.png']);

    fireEvent.contextMenu(local);
    await user.click(await screen.findByText('Show in Finder'));
    expect(sent('reveal_item').at(-1)?.[1].path).toBe('/Users/me');
    expect(await screen.findByText('This item no longer exists.')).toBeDefined();

    fireEvent.contextMenu(await within(remote).findByRole('treeitem', { name: 'site' }));
    expect(await screen.findByText('Open')).toBeDefined();
    expect(screen.queryByText('Show in Finder')).toBeNull();
});

it('finds the icon for a file by its name, then by its longest ending', () => {
    const icon = (name: string) => fileIcon(name)?.src.match(/[^/]+\.svg/)?.[0];

    expect(icon('Dockerfile')).toBe('docker.svg');
    expect(icon('main.RS')).toBe('rust.svg');
    expect(icon('app.d.ts')).toBe('typescript-def.svg');
    expect(icon('paper.sty')).toBe('sty.clone.svg');
    expect(icon('Caddyfile')).toBe('caddy.svg');
    expect(fileIcon('settings.toml')?.light).toContain('toml_light.svg');
    expect(fileIcon('pyproject.toml')?.light).toBeUndefined();
    expect(fileIcon('constructor')).toBeUndefined();
});

it('deletes several items on a host only after a clear answer', async () => {
    let gone = false;

    const { user, sent } = openFiles({
        list_folder: ({ id, path }) => ({
            path,
            entries: gone && id === 'web' ? [] : (listings[`${String(id)}:${String(path)}`] ?? []),
        }),
        delete_items: ({ confirmed }) => {
            if (!confirmed) return { status: 'confirm', ssh: false };

            gone = true;

            return { status: 'deleted', removed: 7, left: [], cancelled: false, error: null };
        },
    });

    const remote = await connect(user);
    const site = await within(remote).findByRole('treeitem', { name: 'site' });

    await user.click(site);
    await user.keyboard('{Shift>}');
    await user.click(within(remote).getByRole('treeitem', { name: 'notes.txt' }));
    await user.keyboard('{/Shift}');
    fireEvent.contextMenu(site);
    await user.click(await screen.findByText('Delete', inMenu));

    const dialog = await screen.findByRole('dialog', { name: 'Delete permanently?' });

    expect(within(dialog).getByText(/on web .*cannot be restored/)).toBeDefined();

    const items = within(within(dialog).getByRole('list', { name: '/home/web' })).getAllByRole('listitem');

    expect(items.map((item) => item.textContent)).toEqual(['site', 'notes.txt']);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(sent('delete_items').map(([, { confirmed }]) => confirmed)).toEqual([false]);

    await user.click(within(remote.closest('section') ?? remote).getByRole('button', { name: 'Delete' }));
    await user.click(
        within(await screen.findByRole('dialog', { name: 'Delete permanently?' })).getByRole('button', {
            name: 'Delete',
        }),
    );
    expect(await screen.findByText('Items deleted: 7')).toBeDefined();
    expect(sent('delete_items').at(-1)?.[1]).toMatchObject({
        location: 'web',
        items: [
            { folder: '/home/web', name: 'site' },
            { folder: '/home/web', name: 'notes.txt' },
        ],
        confirmed: true,
    });
    expect(await screen.findByText('This folder is empty.')).toBeDefined();
});

it('asks before deleting the selected item with the Delete key', async () => {
    const { user, sent } = openFiles({ delete_items: () => ({ status: 'confirm', ssh: false }) });
    const remote = await connect(user);

    await user.click(await within(remote).findByRole('treeitem', { name: 'site' }));
    await user.keyboard('{Backspace}');

    const dialog = await screen.findByRole('dialog', { name: 'Delete permanently?' });

    expect(within(within(dialog).getByRole('list', { name: '/home/web' })).getByText('site')).toBeDefined();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(sent('delete_items').map(([, { confirmed }]) => confirmed)).toEqual([false]);
});

it('groups the items to delete by the folder that holds them', async () => {
    const { user } = openFiles({ delete_items: () => ({ status: 'confirm', ssh: false }) });

    await user.click(await screen.findByRole('treeitem', { name: 'Documents' }));
    await user.keyboard('{ArrowRight}');
    await user.click(await screen.findByRole('treeitem', { name: 'report.csv' }));
    await user.keyboard('{Shift>}');
    await user.click(screen.getByRole('treeitem', { name: 'photo.png' }));
    await user.keyboard('{/Shift}');
    await user.click(screen.getByRole('button', { name: 'Move to Trash' }));

    const dialog = await screen.findByRole('dialog', { name: 'Move to Trash?' });

    const names = (folder: string) =>
        within(within(dialog).getByRole('list', { name: folder }))
            .getAllByRole('listitem')
            .map((item) => item.textContent);

    expect(names('/Users/me/Documents')).toEqual(['report.csv']);
    expect(names('/Users/me')).toEqual(['notes.txt', 'photo.png']);
});

it('moves items here to the Trash, warns about the SSH folder and says what was left', async () => {
    const { user, sent, refreshKeys } = openFiles({
        delete_items: ({ confirmed }) =>
            confirmed
                ? { status: 'deleted', removed: 0, left: ['notes.txt'], cancelled: false, error: 'trash' }
                : { status: 'confirm', ssh: true },
    });

    await user.click(await screen.findByRole('treeitem', { name: 'notes.txt' }));
    await user.click(screen.getByRole('button', { name: 'Move to Trash' }));

    const dialog = await screen.findByRole('dialog', { name: 'Move to Trash?' });

    expect(within(dialog).getByText(/~\/\.ssh/)).toBeDefined();
    expect(within(dialog).queryByText(/cannot be restored/)).toBeNull();
    expect(refreshKeys).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Move to Trash' }));

    const alert = await screen.findByText(/Still there: notes\.txt/);

    expect(alert.textContent).toContain('could not be moved to the Trash');
    expect(alert.getAttribute('role')).toBe('alert');
    expect(sent('list_folder')).toHaveLength(2);
    expect(refreshKeys).toHaveBeenCalledOnce();
});

it('stops a running deletion and says what was left', async () => {
    let finish = (_: unknown) => {};

    const { user, sent } = openFiles({
        delete_items: ({ confirmed }) =>
            confirmed ? new Promise((resolve) => (finish = resolve)) : { status: 'confirm', ssh: false },
    });

    const remote = await connect(user);

    await user.click(await within(remote).findByRole('treeitem', { name: 'site' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await user.click(await screen.findByRole('button', { name: 'Stop deleting' }));
    expect(sent('cancel_copy')[0][1].id).toBe(sent('delete_items')[1][1].id);

    await act(async () => finish({ status: 'deleted', removed: 3, left: ['site'], cancelled: true, error: null }));
    expect(await screen.findByText(/Items deleted: 3.*Stopped.*Still there: site/)).toBeDefined();
});

it('renames an item, and keeps the dialog open while the name is taken', async () => {
    let name = 'notes.txt';

    const { user, sent, refreshKeys } = openFiles({
        list_folder: ({ path }) => ({ path, entries: [entry('photo.png'), entry(name)] }),
        rename_item: (args) => {
            if (args.name === 'photo.png') return Promise.reject('exists');

            name = String(args.name);

            return 'done';
        },
    });

    fireEvent.contextMenu(await screen.findByRole('treeitem', { name: 'notes.txt' }));
    await user.click(await screen.findByText('Rename', inMenu));

    const dialog = await screen.findByRole('dialog', { name: 'Rename' });
    const field = within(dialog).getByRole('textbox', { name: 'Name' });

    expect(field).toHaveProperty('value', 'notes.txt');
    await user.clear(field);
    await user.type(field, 'photo.png{Enter}');
    expect(await within(dialog).findByText('This name is already in use.')).toBeDefined();
    expect(refreshKeys).not.toHaveBeenCalled();
    await user.clear(field);
    await user.type(field, 'a b.txt{Enter}');

    const renamed = await screen.findByRole('treeitem', { name: 'a b.txt' });

    expect(refreshKeys).toHaveBeenCalledOnce();

    expect(renamed.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sent('rename_item').at(-1)?.[1]).toEqual({
        location: 'mac',
        item: { folder: '/Users/me', name: 'notes.txt' },
        name: 'a b.txt',
        confirmed: false,
    });
});

it('creates a folder after a valid name and an answer about the SSH folder', async () => {
    const { user, sent } = openFiles({
        create_folder: ({ confirmed }) => (confirmed ? 'done' : 'confirm'),
    });

    fireEvent.contextMenu(await screen.findByRole('treeitem', { name: 'Documents' }));
    await user.click(await screen.findByText('New folder', inMenu));

    const dialog = await screen.findByRole('dialog', { name: 'New folder' });
    const field = within(dialog).getByRole('textbox', { name: 'Name' });

    expect(within(dialog).getByText('/Users/me/Documents')).toBeDefined();
    for (const invalid of ['a/b', '..', '  ']) {
        await user.clear(field);
        await user.type(field, `${invalid}{Enter}`);
        expect(await within(dialog).findByText(/Enter a name without/)).toBeDefined();
    }

    expect(sent('create_folder')).toEqual([]);
    await user.clear(field);
    await user.type(field, 'new{Enter}');
    expect(await within(dialog).findByText(/~\/\.ssh/)).toBeDefined();
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    // The folder it went into opens, so the user sees the result.
    expect(await screen.findByRole('treeitem', { name: 'report.csv' })).toBeDefined();
    expect(sent('create_folder').map(([, args]) => args)).toEqual(
        [false, true].map((confirmed) => ({
            location: 'mac',
            item: { folder: '/Users/me/Documents', name: 'new' },
            confirmed,
        })),
    );
});

it('creates a folder in the open folder from the button below the list', async () => {
    const { user, sent } = openFiles({ create_folder: () => 'done' });

    await screen.findByRole('treeitem', { name: 'Documents' });
    expect(screen.getByRole('button', { name: 'Rename' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Move to Trash' }).hasAttribute('disabled')).toBe(true);
    await user.click(screen.getByRole('button', { name: 'New folder' }));
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'new{Enter}');
    expect(sent('create_folder')[0][1]).toMatchObject({ item: { folder: '/Users/me', name: 'new' } });
    await vi.waitFor(() => expect(sent('list_folder')).toHaveLength(2));
});
