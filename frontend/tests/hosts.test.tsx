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
    blocks: [
        { kind: 'host', file, line: 1, aliases: ['other'], conditions: [], settings: [] },
        {
            kind: 'host',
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
    let current: HostReport = { status: 'missing', blocks: [], diagnostics: [] };
    mockIPC(() => current);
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
