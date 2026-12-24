import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { TestConnection } from '@/app/connections/template';
import { en } from '@/app/connections/locales/en';
import { es } from '@/app/connections/locales/es';
import { Providers } from '@/core/providers';

afterEach(() => {
    cleanup();
    clearMocks();
});

it('tests only after a click and sends the configured host identity', async () => {
    const invoke = vi.fn(() => 'success');
    mockIPC(invoke);
    render(
        <Providers>
            <TestConnection revision="rev" row={2} path="~/.ssh/id" />
        </Providers>,
    );
    expect(invoke).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('Connected and authenticated.')).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('test_connection', { revision: 'rev', row: 2, path: '~/.ssh/id' });
});

it('does not show a previous host result after selection changes', async () => {
    const pending: { resolve?: (result: string) => void } = {};
    mockIPC(
        () =>
            new Promise<string>((resolve) => {
                pending.resolve = resolve;
            }),
    );
    const { rerender } = render(
        <Providers>
            <TestConnection revision="rev" row={0} />
        </Providers>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Test connection' }));
    rerender(
        <Providers>
            <TestConnection revision="rev" row={1} />
        </Providers>,
    );
    await act(async () => {
        expect(pending.resolve).toBeDefined();
        pending.resolve?.('success');
    });
    expect(screen.queryByText('Connected and authenticated.')).toBeNull();
});

it('sends the unsaved draft and drops its result once the draft changes', async () => {
    const invoke = vi.fn(() => 'success');
    mockIPC(invoke);
    const draft = { alias: 'work', destination: '', user: 'bob', port: '', identities: [] };
    const session = { revision: 'rev', row: 2, draft };
    const { rerender } = render(
        <Providers>
            <TestConnection draft={session} />
        </Providers>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Test unsaved changes' }));
    expect(await screen.findByText('Connected and authenticated.')).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('test_host_draft', { session });
    rerender(
        <Providers>
            <TestConnection draft={{ ...session, draft: { ...draft, user: 'bobby' } }} />
        </Providers>,
    );
    expect(screen.getByRole('button', { name: 'Test unsaved changes' }).dataset.result).toBe('test');
});

it('reports timeouts without losing the action to retry', async () => {
    const invoke = vi.fn().mockResolvedValueOnce('timeout').mockResolvedValueOnce('success');
    mockIPC(invoke);
    const user = userEvent.setup();

    render(
        <Providers>
            <TestConnection revision="rev" row={2} />
        </Providers>,
    );

    const test = screen.getByRole('button', { name: 'Test connection' });

    await user.click(test);
    expect(await screen.findByText('The connection timed out.')).toBeDefined();
    await user.click(test);
    expect(await screen.findByText('Connected and authenticated.')).toBeDefined();
    expect(screen.queryByText('The connection timed out.')).toBeNull();
});

it('explains a missing identity and a named unsupported directive without showing values', async () => {
    const invoke = vi
        .fn()
        .mockResolvedValueOnce('missingIdentity')
        .mockResolvedValueOnce({ unsupportedDirective: 'ProxyCommand' });
    mockIPC(invoke);
    const user = userEvent.setup();

    render(
        <Providers>
            <TestConnection revision="rev" row={0} />
        </Providers>,
    );

    const button = screen.getByRole('button', { name: 'Test connection' });

    await user.click(button);
    expect(await screen.findByText('No identity file is configured for this host.')).toBeDefined();
    await user.click(button);
    expect(await screen.findByText(/ProxyCommand/)).toBeDefined();
});

it('provides specific English and Spanish guidance for common refusals', () => {
    expect(en.missingUser).toContain('user');
    expect(es.missingUser).toContain('usuario');
    expect(en.multipleIdentities).toContain('Keys');
    expect(es.multipleIdentities).toContain('Claves');
    expect(en.missingKnownHosts).toContain('known_hosts');
    expect(es.missingKnownHosts).toContain('known_hosts');
});

it('reports host key failure without offering to trust it', async () => {
    mockIPC(() => 'hostKey');
    render(
        <Providers>
            <TestConnection revision="rev" row={0} />
        </Providers>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('The server key could not be verified using known_hosts.')).toBeDefined();
    expect(screen.queryByRole('button', { name: /trust/i })).toBeNull();
});
