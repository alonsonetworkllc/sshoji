import { clearMocks } from '@tauri-apps/api/mocks';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type { HostBlock, HostReport } from '@/app/hosts/types';
import { InstallKey } from '@/app/keys/install/template';
import type { InstallFailure, InstallReview } from '@/app/keys/install/types';
import { en } from '@/app/keys/install/locales/en';
import type { KeyEntry } from '@/app/keys/types';
import { createAppRouter } from '@/router';
import { Providers } from '@/core/providers';
import { mockIPC } from './ipc';

afterEach(async () => {
    cleanup();
    // Listening stops asynchronously, and needs the mocks until then.
    await act(async () => {});
    clearMocks();
});

const host: HostBlock = {
    kind: 'host',
    aliases: ['work'],
    file: '~/.ssh/config',
    line: 1,
    conditions: [],
    readOnly: null,
    settings: [],
};

const report: HostReport = {
    revision: 'rev',
    status: 'ready',
    createReason: null,
    diagnostics: [],
    blocks: [{ ...host, aliases: ['*.internal'] }, host, { ...host, aliases: ['locked'], readOnly: 'conditional' }],
};

const key: KeyEntry = {
    path: '~/.ssh/laptop',
    kind: 'private',
    status: 'locked',
    algorithm: 'ssh-ed25519',
    fingerprint: 'SHA256:laptop',
    links: [],
};

const account = { name: 'ana', home: '/home/ana', login: true, current: true, installable: true };

const accounts = [
    account,
    { ...account, name: 'bob', home: '/home/bob', current: false },
    { ...account, name: 'daemon', home: '/usr/sbin', login: false, current: false },
];

const review: InstallReview = {
    server: 'work',
    address: '192.0.2.7:22',
    user: 'bob',
    file: '/home/bob/.ssh/authorized_keys',
    algorithm: 'ssh-ed25519',
    fingerprint: 'SHA256:laptop',
    comment: 'ana@laptop',
    sudo: true,
    installed: false,
};

type Answers = Record<string, (input: unknown) => unknown>;

function open(answers: Answers, props: { path?: string; row?: number; keys?: KeyEntry[] } = {}) {
    const close = vi.fn();

    const all: Answers = { open_key_install: () => ({ id: 'one', accounts }), ...answers };
    const invoke = vi.fn((command: string, input?: unknown) => all[command]?.(input));

    mockIPC(invoke);
    const view = render(
        <Providers>
            <InstallKey
                report={report}
                keys={[key]}
                workspace={null}
                path={key.path}
                row={1}
                close={close}
                {...props}
            />
        </Providers>,
    );

    return { user: userEvent.setup(), close, invoke, ...view };
}

const writes = (invoke: ReturnType<typeof open>['invoke']) =>
    invoke.mock.calls.filter(([command]) => command === 'install_key');

it('installs only after the server, user, file and key are reviewed', async () => {
    const { user, invoke, close } = open({ review_key_install: () => review });

    await user.click(await screen.findByRole('button', { name: /^bob/ }));

    const dialog = within(await screen.findByRole('dialog', { name: en.review }));

    for (const fact of [
        'work (192.0.2.7:22)',
        'bob',
        '/home/bob/.ssh/authorized_keys',
        'ssh-ed25519',
        'SHA256:laptop',
        'ana@laptop',
        en.sudoUsed,
    ])
        expect(dialog.getByText(fact)).toBeDefined();

    expect(invoke).toHaveBeenCalledWith('open_key_install', { revision: 'rev', row: 1, identity: null, key: key.path });
    expect(invoke).toHaveBeenCalledWith('review_key_install', { id: 'one', user: 'bob' });
    expect(writes(invoke)).toEqual([]);

    await user.click(dialog.getByRole('button', { name: en.confirm }));
    expect(
        await screen.findByText(
            'The key was added to /home/bob/.ssh/authorized_keys on work. Test the connection to check that the server accepts it.',
        ),
    ).toBeDefined();
    expect(writes(invoke)).toEqual([['install_key', { id: 'one' }]]);

    await user.click(screen.getByRole('button', { name: en.close }));
    expect(close).toHaveBeenCalledOnce();
});

it('says when the user already has the key and offers nothing to install', async () => {
    const { user } = open({ review_key_install: () => ({ ...review, installed: true }) });

    await user.click(await screen.findByRole('button', { name: /^bob/ }));
    expect(await screen.findByText('bob already has this key on work. Nothing was changed.')).toBeDefined();
    expect(screen.queryByRole('button', { name: en.confirm })).toBeNull();
});

it('lists people first, and system users only on request', async () => {
    const { user } = open({});

    expect((await screen.findByRole('button', { name: /^ana/ })).textContent).toContain(en.current);
    expect(screen.queryByRole('button', { name: /^daemon/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: en.showSystem }));
    expect(screen.getByRole('button', { name: /^daemon/ }).textContent).toContain(en.noLogin);
});

it('explains why other users are out of reach without root or sudo', async () => {
    const limited = accounts.map((item) => ({ ...item, installable: item.current }));
    const { user, invoke } = open({ open_key_install: () => ({ id: 'one', accounts: limited }) });
    const bob = await screen.findByRole<HTMLButtonElement>('button', { name: /^bob/ });

    expect(bob.disabled).toBe(true);
    expect(bob.textContent).toContain(en.notAllowed);
    await user.click(bob);
    expect(invoke.mock.calls.some(([command]) => command === 'review_key_install')).toBe(false);
});

it.each<InstallFailure>(['linked', 'unsafe', 'noHome', 'unwritable'])(
    'returns to the users with the reason after %s',
    async (reason) => {
        const { user } = open({
            review_key_install: () => {
                throw reason;
            },
        });

        await user.click(await screen.findByRole('button', { name: /^bob/ }));
        expect((await screen.findByRole('alert')).textContent).toBe(en.errors[reason]);
        expect(screen.getByRole('button', { name: /^ana/ })).toBeDefined();
    },
);

it('never reports a lost connection as installed and signs in again on request', async () => {
    const { user, invoke } = open({
        review_key_install: () => review,
        install_key: () => {
            throw 'lost';
        },
    });

    await user.click(await screen.findByRole('button', { name: /^bob/ }));
    await user.click(await screen.findByRole('button', { name: en.confirm }));
    expect((await screen.findByRole('alert')).textContent).toBe(en.errors.lost);
    await user.click(screen.getByRole('button', { name: en.retry }));
    expect(await screen.findByRole('button', { name: /^bob/ })).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('close_key_install', { id: 'one' });
    expect(writes(invoke)).toHaveLength(1);
});

it('offers no retry after the host configuration changed', async () => {
    open({
        open_key_install: () => {
            throw { connection: 'stale' };
        },
    });

    expect((await screen.findByRole('alert')).textContent).toContain('configuration changed');
    expect(screen.queryByRole('button', { name: en.retry })).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDefined();
});

it('asks which key signs in when the host has several', async () => {
    const several = ['~/.ssh/first', '~/.ssh/second'].map((path): KeyEntry => ({
        ...key,
        path,
        links: [{ row: 1, alias: 'work', origin: 'explicit', declared: path }],
    }));

    const { user, invoke } = open(
        {
            open_key_install: (input) => {
                if (JSON.stringify(input).includes('"identity":null')) throw { connection: 'multipleIdentities' };

                return { id: 'one', accounts };
            },
        },
        { keys: several },
    );

    await user.click(await screen.findByRole('button', { name: 'second' }));
    expect(await screen.findByRole('button', { name: /^ana/ })).toBeDefined();
    expect(invoke).toHaveBeenLastCalledWith('open_key_install', {
        revision: 'rev',
        row: 1,
        identity: '~/.ssh/second',
        key: key.path,
    });
});

it('offers to trust a new server and then lists its users', async () => {
    let known = false;

    const { user } = open({
        open_key_install: () => {
            if (known) return { id: 'one', accounts };

            throw {
                connection: { unknownHost: { address: 'work', algorithm: 'ssh-ed25519', fingerprint: 'SHA256:s' } },
            };
        },
        trust_server: () => {
            known = true;
        },
    });

    await user.click(await screen.findByRole('button', { name: 'Trust server' }));
    expect(await screen.findByRole('button', { name: /^ana/ })).toBeDefined();
});

it('replaces a changed server key after a review, then asks for the passphrase and lists the users', async () => {
    const server = { address: 'work', algorithm: 'ssh-ed25519', fingerprint: 'SHA256:new' };
    const problems: unknown[] = [
        { changedHostKey: { ...server, saved: [{ ...server, fingerprint: 'SHA256:old' }] } },
        { lockedIdentity: '~/.ssh/work' },
    ];

    const { user, invoke } = open({
        open_key_install: () => {
            const [connection] = problems;

            if (connection) throw { connection };

            return { id: 'one', accounts };
        },
        replace_server_key: () => void problems.shift(),
        unlock_key: () => void problems.shift(),
    });

    await user.click(await screen.findByRole('button', { name: 'Replace key' }));
    await user.type(await screen.findByLabelText('Passphrase'), 'open sesame');
    await user.click(screen.getByRole('button', { name: 'Unlock key' }));

    expect(await screen.findByRole('button', { name: /^ana/ })).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('replace_server_key', { address: 'work', fingerprint: 'SHA256:new' });
    expect(invoke).toHaveBeenCalledWith('unlock_key', { path: '~/.ssh/work', passphrase: 'open sesame' });
});

it('asks for the passphrase again after the question was cancelled', async () => {
    const { user } = open({
        open_key_install: () => {
            throw { connection: { lockedIdentity: '~/.ssh/work' } };
        },
    });

    const question = within(await screen.findByRole('dialog', { name: 'Enter the passphrase of this key' }));

    await user.click(question.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Passphrase')).toBeNull();
    await user.click(await screen.findByRole('button', { name: en.retry }));
    expect(await screen.findByLabelText('Passphrase')).toBeDefined();
});

it('returns to the key choice when the chosen key is not accepted', async () => {
    const several = ['~/.ssh/first', '~/.ssh/second'].map((path): KeyEntry => ({
        ...key,
        path,
        links: [{ row: 1, alias: 'work', origin: 'explicit', declared: path }],
    }));

    const { user } = open(
        {
            open_key_install: (input) => {
                throw {
                    connection: JSON.stringify(input).includes('"identity":null')
                        ? 'multipleIdentities'
                        : 'authentication',
                };
            },
        },
        { keys: several },
    );

    await user.click(await screen.findByRole('button', { name: 'second' }));
    await user.click(await screen.findByRole('button', { name: 'Choose another key' }));
    expect(await screen.findByRole('button', { name: 'first' })).toBeDefined();
});

it('starts from a key by choosing one editable host', async () => {
    const { user, invoke } = open({}, { row: undefined });

    expect(screen.queryByRole('button', { name: /internal/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^locked/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /^work/ }));
    expect(await screen.findByRole('button', { name: /^ana/ })).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('open_key_install', { revision: 'rev', row: 1, identity: null, key: key.path });
});

it('starts from a host with only the keys whose public half is known', async () => {
    const hidden = { ...key, path: '~/.ssh/pem', fingerprint: null };
    const { user } = open(
        {},
        { path: undefined, keys: [hidden, { ...key, path: '~/.ssh/gone', status: 'missing' }, key] },
    );

    expect(screen.queryByRole('button', { name: /pem|gone/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /^laptop/ }));
    expect(await screen.findByRole('button', { name: /^ana/ })).toBeDefined();
});

it('offers a key from an editable host only', async () => {
    mockIPC((command) => {
        if (command === 'read_keys') return { revision: 'rev', partial: false, keys: [key] };

        if (command === 'read_workspace') return { machines: [], groups: [] };

        return report;
    });

    const user = userEvent.setup();
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/'] }));

    render(
        <Providers>
            <RouterProvider router={router} />
        </Providers>,
    );

    await user.click(await screen.findByRole('button', { name: 'work' }));
    await user.click(await screen.findByRole('button', { name: en.action }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: /^laptop/ })).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await user.click(screen.getByRole('button', { name: 'locked' }));
    expect(screen.queryByRole('button', { name: en.action })).toBeNull();
});

it('signs out when it closes, even if the server answers late', async () => {
    const late: { answer?: (value: unknown) => void } = {};
    const { unmount, invoke } = open({ open_key_install: () => new Promise((resolve) => (late.answer = resolve)) });

    await waitFor(() => expect(late.answer).toBeDefined());
    unmount();
    late.answer?.({ id: 'late', accounts });
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('close_key_install', { id: 'late' }));
});
