import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { PingHost } from '@/app/connections/components/ping-host';
import { TestConnection } from '@/app/connections/template';
import { en } from '@/app/connections/locales/en';
import { es } from '@/app/connections/locales/es';
import { Providers } from '@/core/providers';

afterEach(() => {
    cleanup();
    clearMocks();
    vi.useRealTimers();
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

it.each([
    ['success', 'test'],
    ['timeout', 'timeout'],
])('after a moment, %s shows as %s', async (outcome, later) => {
    vi.useFakeTimers();
    mockIPC(() => outcome);
    render(
        <Providers>
            <TestConnection revision="rev" row={2} />
        </Providers>,
    );

    const test = screen.getByRole('button', { name: 'Test connection' });

    await act(async () => {
        fireEvent.click(test);
        await vi.advanceTimersByTimeAsync(0);
    });
    expect(test.dataset.result).toBe(outcome);
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(test.dataset.result).toBe(later);
});

it('returns a passed ping to its own icon', async () => {
    vi.useFakeTimers();
    mockIPC(() => ({ reachable: 23 }));
    render(
        <Providers>
            <PingHost revision="rev" row={2} />
        </Providers>,
    );

    const ping = screen.getByRole('button', { name: 'Ping' });

    await act(async () => {
        fireEvent.click(ping);
        await vi.advanceTimersByTimeAsync(0);
    });
    expect(ping.dataset.result).toBe('success');
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(ping.dataset.result).toBe('test');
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
});

it.each([
    ['hostKey', en.hostKey],
    ['changedHostKey', en.changedHostKey],
])('never offers to trust a server after %s', async (outcome, message) => {
    mockIPC(() => outcome);
    render(
        <Providers>
            <TestConnection revision="rev" row={0} />
        </Providers>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText(message)).toBeDefined();
    expect(screen.queryByRole('dialog')).toBeNull();
});

const unknownHost = { address: '[example.com]:2222', algorithm: 'ssh-ed25519', fingerprint: 'SHA256:abc' };

it('trusts the key it showed and then tests again', async () => {
    const user = userEvent.setup();
    let known = false;
    const invoke = vi.fn((command: string) => {
        if (command === 'trust_server') known = true;
        else return known ? 'success' : { unknownHost };
    });
    mockIPC(invoke);
    render(
        <Providers>
            <TestConnection revision="rev" row={0} />
        </Providers>,
    );

    await user.click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('SHA256:abc')).toBeDefined();
    expect(screen.getByText('[example.com]:2222')).toBeDefined();
    expect(known).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Trust server' }));
    expect(await screen.findByText('Connected and authenticated.')).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('trust_server', { address: '[example.com]:2222', fingerprint: 'SHA256:abc' });
    expect(screen.queryByRole('dialog')).toBeNull();
});

it('asks again on the next test after the user cancels', async () => {
    const user = userEvent.setup();
    const invoke = vi.fn(() => ({ unknownHost: { ...unknownHost } }));
    mockIPC(invoke);
    render(
        <Providers>
            <TestConnection revision="rev" row={0} />
        </Providers>,
    );

    await user.click(screen.getByRole('button', { name: 'Test connection' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(invoke).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByRole('dialog', { name: 'Trust this server?' })).toBeDefined();
});

it('explains why a key was not trusted and stops offering it', async () => {
    const user = userEvent.setup();
    mockIPC((command) => {
        if (command === 'trust_server') throw 'changed';

        return { unknownHost };
    });
    render(
        <Providers>
            <TestConnection revision="rev" row={0} />
        </Providers>,
    );

    await user.click(screen.getByRole('button', { name: 'Test connection' }));
    await user.click(await screen.findByRole('button', { name: 'Trust server' }));
    expect((await screen.findByRole('alert')).textContent).toBe(en.trust.errors.changed);
    expect(screen.queryByRole('button', { name: 'Trust server' })).toBeNull();
});
