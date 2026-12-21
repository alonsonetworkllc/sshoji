import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import { Providers } from '@/core/providers';
import { createAppRouter } from '@/router';

afterEach(() => {
    cleanup();
    clearMocks();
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

    mockIPC((command, args) => {
        if (command === 'read_hosts') return report();
        if (command === 'read_workspace') return { machines: [], groups: [] };
        if (command === 'read_keys')
            return {
                revision,
                partial: false,
                keys: paths.map((path) => ({
                    path,
                    kind: 'private',
                    status: 'available',
                    algorithm: 'ssh-ed25519',
                    fingerprint: null,
                    links: [{ row: 0, alias: 'alpha', declared: path, origin: 'explicit' }],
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
            return { report: report(), backup: null, workspacePending: false };
        }

        throw new Error(command);
    });

    const user = userEvent.setup();
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/'] }));

    render(
        <Providers>
            <RouterProvider router={router} />
        </Providers>,
    );
    await user.click((await screen.findAllByRole('button', { name: /Remove identity/i }))[0]);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Save changes' }));
    await screen.findByRole('table');
    await user.click(screen.getByRole('tab', { name: 'Keys' }));

    const panel = await screen.findByRole('tabpanel', { name: 'Keys' });

    expect(await within(panel).findByRole('button', { name: '~/.ssh/second' })).toBeDefined();
    expect(within(panel).getByText('alpha')).toBeDefined();
    expect(panel.textContent).not.toContain('~/.ssh/first');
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
    expect(await screen.findByText('~/.ssh/finance.pem')).toBeDefined();
    expect(screen.getByText(/Pattern/)).toBeDefined();
    await user.click(await screen.findByRole('button', { name: 'Work' }));
    const detail = screen.getByRole('region', { name: 'reports' });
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
