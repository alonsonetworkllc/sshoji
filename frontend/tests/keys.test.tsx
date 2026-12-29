import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type { HostReport, SaveResult } from '@/app/hosts/types';
import { AssignDialog } from '@/app/keys/list/components/assign-dialog';
import { KeyList } from '@/app/keys/list/template';
import type { Inventory, KeyEntry } from '@/app/keys/types';
import { Providers } from '@/core/providers';
import { unused } from './ipc';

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

async function add(user: ReturnType<typeof userEvent.setup>, action: RegExp) {
    await user.click(button('Add keys'));
    await user.click(await screen.findByRole('menuitem', { name: action, hidden: true }));
}

it('reviews the right-clicked local key, not the selected key, and refreshes only after confirmation', async () => {
    const local = { ...key, path: '~/.ssh/work', links: [] };
    const invoke = vi.fn(async (command: string) => (command === 'preview_trash_keys' ? 'approval' : undefined));

    mockIPC(invoke);
    const { user, refreshKeys } = open({ ...inventory, keys: [key, local] });

    fireEvent.contextMenu(button(local.path));
    await user.click(await screen.findByText('Move to Trash…'));

    const dialog = within(await screen.findByRole('dialog'));

    expect(dialog.getByText(local.path)).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('preview_trash_keys', {
        keys: [{ path: local.path, fingerprint: key.fingerprint }],
        revision: 'current',
    });
    expect(refreshKeys).not.toHaveBeenCalled();

    await user.click(await dialog.findByRole('button', { name: 'Move to Trash' }));

    expect(invoke).toHaveBeenCalledWith('trash_keys', { id: 'approval' });
    await waitFor(() => expect(refreshKeys).toHaveBeenCalledOnce());
});

it('reviews all selected keys together, leaves out those a host uses and warns when only some moved', async () => {
    const [one, two, used] = ['one', 'two', 'used'].map((name) => ({
        ...key,
        path: `~/.ssh/${name}`,
        links: name === 'used' ? key.links : [],
    }));
    const outside = { ...key, path: '/tmp/other', links: [] };
    const invoke = vi.fn(async (command: string) => {
        if (command === 'trash_keys') throw 'failed';

        return 'approval';
    });

    mockIPC(invoke);
    const { user, refreshKeys } = open({ ...inventory, keys: [one, two, used, outside] });

    await user.click(button(one.path));
    await user.keyboard('{Shift>}');
    await user.click(button(outside.path));
    await user.keyboard('{/Shift}{Backspace}');

    const dialog = within(await screen.findByRole('dialog', { name: 'Move 2 keys to Trash?' }));

    expect(invoke).toHaveBeenCalledWith('preview_trash_keys', {
        keys: [one, two].map(({ path, fingerprint }) => ({ path, fingerprint })),
        revision: 'current',
    });
    expect(dialog.getByText('These keys stay, because hosts use them:')).toBeDefined();
    expect(dialog.getByText(used.path)).toBeDefined();
    expect(dialog.queryByText(outside.path)).toBeNull();

    await user.click(await dialog.findByRole('button', { name: 'Move to Trash' }));
    expect((await dialog.findByRole('alert')).textContent).toMatch(/Some of these keys may already be in Trash/);
    expect(refreshKeys).toHaveBeenCalledOnce();
});

it('offers to install a key from its menu and inspector, unless its public half is unknown', async () => {
    const hidden = { ...key, path: '~/.ssh/pem', fingerprint: null };
    const { user } = open({ ...inventory, keys: [{ ...key, path: '~/.ssh/work' }, hidden] });

    await user.click(button('Install on a server…'));
    expect(within(screen.getByRole('dialog')).getByText('~/.ssh/work')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.contextMenu(button('~/.ssh/work'));
    await user.click(await screen.findByRole('menuitem', { name: 'Install on a server…', hidden: true }));
    expect(within(screen.getByRole('dialog')).getByText('~/.ssh/work')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await user.click(button('~/.ssh/pem'));
    expect(screen.queryByRole('button', { name: 'Install on a server…' })).toBeNull();
});

it('lists attached hosts instead of offering to trash their key', async () => {
    const local = { ...key, path: '~/.ssh/work' };
    const invoke = vi.fn();
    mockIPC(invoke);

    const { user } = open({ ...inventory, keys: [local] });

    fireEvent.contextMenu(button(local.path));
    await user.click(await screen.findByText('Move to Trash…'));

    const dialog = within(await screen.findByRole('dialog'));

    expect(dialog.getByText('work')).toBeDefined();
    expect(dialog.queryByRole('button', { name: 'Move to Trash' })).toBeNull();

    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(invoke).not.toHaveBeenCalled();
});

it('keeps external files read-only and explains an incomplete PEM in the row and inspector', async () => {
    const broken: KeyEntry = { ...key, status: 'invalid', kind: 'unknown', reason: 'incompletePem', fingerprint: null };

    const { user } = open({ ...inventory, keys: [broken] });

    const row = button(key.path);
    const reason = row.getAttribute('aria-description');

    expect(reason).toMatch(/END/);
    expect(within(screen.getByRole('region', { name: key.path })).getByText(reason ?? '')).toBeDefined();

    const warning = row.querySelector('.key-warning');

    if (!warning) throw new Error('Missing key warning');

    await user.hover(warning);
    // jsdom treats manual popovers as hidden even when the SDK opens them.
    const tip = () => screen.getAllByRole('tooltip', { hidden: true }).find((node) => node.hasAttribute('data-open'));

    await waitFor(() => expect(tip()?.textContent).toBe(reason));
    await user.unhover(warning);
    fireEvent.contextMenu(row);
    expect(await screen.findByText('Copy path')).toBeDefined();
    expect(screen.queryByText('Move to Trash…')).toBeNull();
});
afterEach(() => {
    cleanup();
    clearMocks();
});

const pair = { path: '~/.ssh/work', publicPath: '~/.ssh/work.pub', fingerprint: 'SHA256:new' };

it('validates masked confirmation and refreshes keys only after generation', async () => {
    const invoke = vi.fn(() => pair);
    mockIPC(invoke);
    const { user, refreshKeys } = open();

    await add(user, /^Generate/);

    const dialog = within(screen.getByRole('dialog'));
    const submit = dialog.getByRole('button', { name: 'Generate' });
    await user.click(dialog.getByRole('switch', { name: 'Protect with a passphrase' }));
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
        algorithm: 'ed25519',
        format: 'openssh',
    });
    expect(refreshKeys).toHaveBeenCalledOnce();
});

it('defaults to an unencrypted Ed25519 key and offers compatible formats', async () => {
    const invoke = vi.fn(() => pair);
    mockIPC(invoke);
    const { user } = open();

    await add(user, /^Generate/);
    const dialog = within(screen.getByRole('dialog'));
    const algorithm = within(dialog.getByRole('group', { name: 'Algorithm' }));
    const format = within(dialog.getByRole('group', { name: 'Private key format' }));
    expect(dialog.getByText(/Without a passphrase/)).toBeDefined();
    expect(dialog.queryByLabelText('Passphrase')).toBeNull();
    const pem = format.getByRole('radio', { name: 'PEM' });
    expect(pem.matches(':disabled')).toBe(true);

    await user.click(algorithm.getByRole('radio', { name: 'RSA' }));
    await user.click(pem);
    await user.click(algorithm.getByRole('radio', { name: 'Ed25519' }));
    expect(format.getByRole('radio', { name: 'OpenSSH', checked: true })).toBeDefined();
    await user.keyboard('{ArrowRight}');
    expect(algorithm.getByRole('radio', { name: 'RSA', checked: true })).toBeDefined();
    await user.click(pem);
    await user.click(dialog.getByRole('button', { name: 'About the selected algorithm and format' }));
    expect(screen.getByText(/RSA uses .*PKCS#8/)).toBeDefined();
    await user.type(dialog.getByLabelText('File name'), 'work key');
    await user.click(dialog.getByRole('button', { name: 'Generate' }));

    expect(await dialog.findByText(pair.fingerprint)).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('generate_key', {
        name: 'work-key',
        comment: '',
        passphrase: '',
        allowEmpty: true,
        algorithm: 'rsa',
        format: 'pem',
    });
});

it('explains an incomplete scan from a header button only when the scan is incomplete', async () => {
    const { user } = open({ ...inventory, partial: true });

    await user.click(button('Some locations could not be fully scanned.'));
    expect(screen.getByText(/Some keys may be missing/)).toBeDefined();
    cleanup();
    open();
    expect(screen.queryByRole('button', { name: /fully scanned/ })).toBeNull();
});

it('dismisses generation help without submitting or closing the form', async () => {
    const invoke = vi.fn(() => pair);
    mockIPC(invoke);
    const { user } = open();

    await add(user, /^Generate/);
    const dialog = within(screen.getByRole('dialog', { name: 'Generate key' }));
    const help = dialog.getByRole('button', { name: 'About the selected algorithm and format' });

    await user.click(help);
    expect(screen.getByText(/Ed25519 is compact and recommended/)).toBeDefined();
    expect(invoke).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(screen.queryByText(/Ed25519.*recommended/i)).toBeNull();
    expect(dialog.getByLabelText('File name')).toBeDefined();
    expect(invoke).not.toHaveBeenCalled();
});

it('opens a fresh form when Generate is pressed before the success dialog finishes exiting', async () => {
    mockIPC(() => pair);

    const { user } = open();
    const trigger = button('Add keys');

    await add(user, /^Generate/);

    const dialog = within(screen.getByRole('dialog'));

    await user.type(dialog.getByLabelText('File name'), 'work');
    await user.click(dialog.getByRole('button', { name: 'Generate' }));

    const done = await dialog.findByRole('button', { name: 'Done' });

    fireEvent.click(done);
    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole('menuitem', { name: /^Generate/, hidden: true }));

    const next = within(await screen.findByRole('dialog', { name: 'Generate key' }));

    expect(next.queryByLabelText('Passphrase')).toBeNull();
    expect(next.queryByText(pair.fingerprint)).toBeNull();
});

it('limits public comments to 1024 UTF-8 bytes before invoking generation', async () => {
    const invoke = vi.fn(() => pair);
    mockIPC(invoke);

    const { user } = open();

    await add(user, /^Generate/);

    const dialog = within(screen.getByRole('dialog'));
    const submit = dialog.getByRole('button', { name: 'Generate' });
    const comment = dialog.getByLabelText('Public comment (optional)');

    await user.type(dialog.getByLabelText('File name'), 'work');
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

it('clears secrets on cancellation and when passphrase protection is switched off', async () => {
    const invoke = vi.fn().mockRejectedValueOnce('collision').mockResolvedValue(pair);
    mockIPC(invoke);
    const { user, refreshKeys } = open();

    await add(user, /^Generate/);
    await user.click(screen.getByRole('switch', { name: 'Protect with a passphrase' }));
    await user.type(screen.getByLabelText('Passphrase'), 'discard');
    await user.click(button('Cancel'));
    await waitFor(() => expect(screen.queryByLabelText('Passphrase')).toBeNull());
    expect(invoke).not.toHaveBeenCalled();
    await add(user, /^Generate/);

    const dialog = within(screen.getByRole('dialog'));
    const submit = dialog.getByRole('button', { name: 'Generate' });
    const name = dialog.getByLabelText('File name');

    expect(dialog.queryByDisplayValue('discard')).toBeNull();
    await user.type(name, '../work');
    await user.click(dialog.getByRole('switch', { name: 'Protect with a passphrase' }));
    await user.type(dialog.getByLabelText('Passphrase'), 'discard');
    await user.click(dialog.getByRole('switch', { name: 'Protect with a passphrase' }));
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
        algorithm: 'ed25519',
        format: 'openssh',
    });
});

it.each([
    ['~/.ssh/work', 'work', '~/.ssh'],
    ['/work', 'work', '/'],
    ['C:\\keys\\work', 'work', 'C:\\keys'],
    ['%h.pem', '%h.pem', 'Unresolved reference'],
])('shows where %s is stored', (path, name, folder) => {
    open({ ...inventory, keys: [{ ...key, path }] });

    const row = within(button(path));

    expect(row.getByText(name)).toBeDefined();
    expect(row.getByText(folder)).toBeDefined();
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
    const saved: SaveResult = { report, backup: null, version: 1, workspacePending: false };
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

it('explains why a missing key is listed and offers to remove it from its host', async () => {
    const missing: KeyEntry = { ...key, status: 'missing', reason: 'missing', algorithm: null, fingerprint: null };
    const invoke = vi.fn(() => ({ id: 'approved', file, line: 1, earlier: [], diff: [] }));

    mockIPC(invoke);

    const { user } = open({ ...inventory, keys: [missing] });

    expect(await screen.findByText(/your SSH config still names it/)).toBeDefined();
    expect(button('Remove from work').textContent).toBe('Remove from work');
    await user.click(button('Remove from work'));
    await user.click(button('Preview changes'));
    expect(invoke).toHaveBeenCalledWith('preview_host_block', {
        session: expect.objectContaining({ row: 0, draft: expect.objectContaining({ identities: ['~/.ssh/keep'] }) }),
    });
});

it('does not promise a way to remove a missing key that only shared settings name', async () => {
    const links: KeyEntry['links'] = [{ row: 0, alias: 'work', origin: 'inherited', declared: '~/Work Key' }];

    open({ ...inventory, keys: [{ ...key, status: 'missing', reason: 'missing', links }] });

    expect(await screen.findByText('Inherited')).toBeDefined();
    expect(screen.queryByText(/your SSH config still names it/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove from work' })).toBeNull();
});

it('groups assignable hosts and selects a host once when it is in two groups', async () => {
    const block = report.blocks[0]!;
    const machine = { ...unused, file, attached: true, icon: '', annotations: [], description: '' };
    const assign = vi.fn();

    render(
        <Providers>
            <AssignDialog
                path={key.path}
                report={{
                    ...report,
                    blocks: ['web', 'db', 'spare'].map((alias, index) => ({ ...block, aliases: [alias], line: index })),
                }}
                rows={[0, 1, 2]}
                workspace={{
                    machines: [
                        { ...machine, id: 'w', alias: 'web', groups: ['prod', 'client'] },
                        { ...machine, id: 'd', alias: 'db', groups: ['prod'] },
                        { ...machine, id: 's', alias: 'spare', groups: ['keys-only'] },
                    ],
                    groups: [
                        { id: 'prod', name: 'Production' },
                        { id: 'client', name: 'Client' },
                        { id: 'keys-only', name: 'Keys only', hosts: false },
                    ],
                }}
                close={vi.fn()}
                assign={assign}
            />
        </Providers>,
    );

    const user = userEvent.setup();
    const hosts = () =>
        screen.getAllByRole('group').map((group) => [
            group.getAttribute('aria-label'),
            within(group)
                .getAllByRole('checkbox')
                .map((item) => item.textContent?.split('~')[0]),
        ]);

    expect(hosts()).toEqual([
        ['Production', ['web', 'db']],
        ['Client', ['web']],
        ['Ungrouped', ['spare']],
    ]);

    await user.click(within(screen.getByRole('group', { name: 'Production' })).getByRole('checkbox', { name: /web/ }));
    expect(screen.getAllByRole('checkbox', { name: /web/, checked: true })).toHaveLength(2);
    expect(screen.getByText('Selected: 1')).toBeDefined();
    await user.type(screen.getByRole('searchbox'), 'db');
    expect(hosts()).toEqual([['Production', ['db']]]);
    await user.click(button('Review changes'));
    expect(assign).toHaveBeenCalledWith([0]);
});

it('appends a locked key without replacing existing identities', async () => {
    const { user } = open();
    expect(screen.queryByRole('button', { name: `Assign ${key.path}` })).toBeNull();
    await user.click(button('/tmp/other'));
    await user.click(button('Assign /tmp/other'));
    await user.click(screen.getByRole('checkbox', { name: /work/ }));
    await user.click(button('Review changes'));
    await user.click(button('Cancel'));
    await user.click(button('Assign /tmp/other'));
    await user.click(screen.getByRole('checkbox', { name: /work/ }));
    await user.click(button('Review changes'));
    expect(screen.getByDisplayValue('~/.ssh/keep')).toBeDefined();
    expect(screen.getByDisplayValue('~/Work Key')).toBeDefined();
    expect(screen.getByDisplayValue('/tmp/other')).toBeDefined();
});

it.each(['staging', 'work'])('retains the selected declaration when the second alias is %s', async (alias) => {
    const other = { ...report.blocks[0], aliases: [alias], line: 5 };
    const hostReport: HostReport = { ...report, blocks: [...report.blocks, other] };
    const data = { ...inventory, keys: [{ ...key, links: [] }] };
    const saved: SaveResult = {
        report: { ...hostReport, blocks: [report.blocks[0], { ...other, line: 6 }] },
        backup: null,
        version: 1,
        workspacePending: false,
    };
    const invoke = vi.fn((command: string) =>
        command === 'save_host'
            ? saved
            : {
                  id: 'approved',
                  file,
                  line: 1,
                  earlier: [],
                  diff: [{ kind: 'add', line: 2, text: 'IdentityFile key' }],
              },
    );

    mockIPC(invoke);
    render(
        <Providers>
            <KeyList
                onImport={vi.fn()}
                importing={false}
                report={hostReport}
                inventory={data}
                onReload={vi.fn()}
                refreshKeys={vi.fn()}
                onSaved={vi.fn()}
                editing={false}
                onEditingChange={vi.fn()}
            />
        </Providers>,
    );

    const user = userEvent.setup();

    await user.click(button(`Assign ${key.path}`));
    const assignment = within(screen.getByRole('dialog'));

    expect(assignment.getByText(key.path)).toBeDefined();
    await user.type(screen.getByRole('searchbox', { name: 'Search hosts' }), 'work');
    await user.keyboard('{ArrowDown} ');
    expect(screen.getByRole('checkbox', { name: /work.*:1$/, checked: true })).toBe(document.activeElement);
    await user.click(assignment.getByRole('button', { name: 'Clear search' }));
    expect(assignment.getByRole('searchbox')).toBe(document.activeElement);
    await user.click(screen.getByRole('checkbox', { name: /:5$/ }));
    expect(assignment.getByText('Selected: 2')).toBeDefined();
    await user.click(button('Review changes'));
    await user.click(button('Preview changes'));
    await user.click(await screen.findByRole('button', { name: 'Save changes' }));
    await user.click(await screen.findByRole('button', { name: 'Preview changes' }));
    expect(invoke).toHaveBeenLastCalledWith('preview_host_block', {
        session: expect.objectContaining({
            row: 1,
            draft: expect.objectContaining({ identities: expect.arrayContaining([key.path]) }),
        }),
    });
});

it('follows a changed selected key path without losing the list', async () => {
    const props = {
        onImport: vi.fn(),
        importing: false,
        report,
        inventory,
        onReload: vi.fn(),
        refreshKeys: vi.fn(),
        onSaved: vi.fn(),
        editing: false,
        onEditingChange: vi.fn(),
    };
    const view = render(
        <Providers>
            <KeyList {...props} selectedKey={`false:${key.path}`} />
        </Providers>,
    );

    expect(button(key.path).getAttribute('aria-pressed')).toBe('true');
    view.rerender(
        <Providers>
            <KeyList {...props} selectedKey="false:/tmp/other" />
        </Providers>,
    );
    await waitFor(() => expect(button('/tmp/other').getAttribute('aria-pressed')).toBe('true'));
});

it('offers permission repair only for unsafe private keys', async () => {
    const invoke = vi.fn(() => undefined);

    mockIPC(invoke);
    const local = { ...key, path: '~/.ssh/work' };
    const { user, refreshKeys } = open({
        ...inventory,
        keys: [
            { ...key, status: 'unsafe' },
            { ...local, status: 'unsafe' },
        ],
    });

    expect(screen.queryByRole('button', { name: 'Fix permissions' })).toBeNull();
    await user.click(button(local.path));

    await user.click(button('Fix permissions'));
    expect(invoke).toHaveBeenCalledWith('fix_key_permissions', { path: local.path });
    await waitFor(() => expect(refreshKeys).toHaveBeenCalledOnce());
});

it('does not offer edits with stale rows or another active draft', async () => {
    const { onReload } = open({ ...inventory, revision: 'old' });
    expect(screen.queryByRole('button', { name: /Remove from|Assign/ })).toBeNull();
    expect(onReload).not.toHaveBeenCalled();
    cleanup();
    open(inventory, true);
    expect(button('Reload').hasAttribute('disabled')).toBe(true);
    fireEvent.click(button('Add keys'));
    for (const name of [/stored elsewhere/, /key folder/])
        expect((await screen.findByRole('menuitem', { name, hidden: true })).getAttribute('aria-disabled')).toBe(
            'true',
        );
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
    await add(user, /key folder/);
    expect(screen.queryByRole('button', { name: /Remove from|Assign/ })).toBeNull();
    expect(onEditingChange).toHaveBeenCalledWith(true);
    picker.resolve?.(true);
    await screen.findByRole('button', { name: 'Remove from work' });
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
    expect(onReload).toHaveBeenCalledOnce();
});

it('opens the menu for adding a key from the keyboard', async () => {
    const { user } = open();

    await user.keyboard('{Meta>}n{/Meta}');
    expect(await screen.findByRole('menuitem', { name: /^Generate/, hidden: true })).toBeDefined();
});

it('refreshes selected locations only after permission is granted', async () => {
    mockIPC((command) => command === 'choose_key_folder');
    const { user, onReload } = open();
    await add(user, /stored elsewhere/);
    expect(onReload).not.toHaveBeenCalled();
    await add(user, /key folder/);
    expect(onReload).toHaveBeenCalledTimes(1);
});
