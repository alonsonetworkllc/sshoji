import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { PingHost } from '@/app/connections/components/ping-host';
import { TestConnection } from '@/app/connections/template';
import { en } from '@/app/connections/locales/en';
import { es } from '@/app/connections/locales/es';
import type { Outcome } from '@/app/connections/types';
import { useAppForm } from '@/core/form';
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

it.each<[string, Outcome, string]>([
    ['an unverified key', 'hostKey', en.hostKey],
    [
        'a jump server without a key',
        { jump: { server: 'bob@gate:2222', problem: 'missingIdentity' } },
        `Jump server bob@gate:2222: ${en.jumpProblems.missingIdentity}`,
    ],
    [
        'a setting of a jump server',
        { jump: { server: 'gate', problem: { unsupportedDirective: 'Ciphers' } } },
        `Jump server gate: ${en.unsupportedDirective} Ciphers`,
    ],
])('explains %s without asking anything', async (_name, outcome, message) => {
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

const changedHostKey = {
    address: '[example.com]:2222',
    algorithm: 'ssh-ed25519',
    fingerprint: 'SHA256:new',
    saved: [
        { address: '[example.com]:2222', algorithm: 'ssh-ed25519', fingerprint: 'SHA256:old' },
        { address: '[example.com]:2222', algorithm: 'ssh-ed25519', fingerprint: 'SHA256:older' },
    ],
};

it('replaces a changed key only after a review that shows both keys and the risk', async () => {
    const user = userEvent.setup();
    let replaced = false;
    const invoke = vi.fn((command: string) => {
        if (command === 'replace_server_key') replaced = true;
        else return replaced ? 'success' : { changedHostKey };
    });
    mockIPC(invoke);
    render(
        <Providers>
            <TestConnection revision="rev" row={0} />
        </Providers>,
    );

    await user.click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByRole('dialog', { name: 'The key of this server changed' })).toBeDefined();
    ['[example.com]:2222', 'SHA256:old', 'SHA256:older', 'SHA256:new', en.replace.warning].forEach((text) =>
        expect(screen.getByText(text)).toBeDefined(),
    );
    expect(screen.queryByRole('button', { name: 'Trust server' })).toBeNull();
    expect(replaced).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Replace key' }));
    expect(await screen.findByText('Connected and authenticated.')).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('replace_server_key', {
        address: '[example.com]:2222',
        fingerprint: 'SHA256:new',
    });
});

it('says that nothing was replaced when known_hosts changed after the review', async () => {
    const user = userEvent.setup();
    mockIPC((command) => {
        if (command === 'replace_server_key') throw 'changed';

        return { changedHostKey };
    });
    render(
        <Providers>
            <TestConnection revision="rev" row={0} />
        </Providers>,
    );

    await user.click(screen.getByRole('button', { name: 'Test connection' }));
    await user.click(await screen.findByRole('button', { name: 'Replace key' }));
    expect(await screen.findByText(en.replace.errors.changed)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Replace key' })).toBeNull();
});

/** The inspector renders the draft test inside the host form. */
function Editor({ save }: { save: () => void }) {
    const form = useAppForm({ defaultValues: {}, onSubmit: save });
    const draft = { alias: 'work', destination: '', user: 'bob', port: '', identities: [] };

    return (
        <form.AppForm>
            <form.Form>
                <TestConnection draft={{ revision: 'rev', row: 2, draft }} />
            </form.Form>
        </form.AppForm>
    );
}

it('asks for a passphrase again after a wrong one, then tests without sending it or saving the draft', async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    let locked = true;
    const invoke = vi.fn((command: string, args: unknown) => {
        if (command !== 'unlock_key') return locked ? { lockedIdentity: '~/.ssh/id' } : 'success';

        if (!JSON.stringify(args).includes('right')) throw 'wrong';

        locked = false;
    });
    mockIPC(invoke);
    render(
        <Providers>
            <Editor save={save} />
        </Providers>,
    );

    await user.click(screen.getByRole('button', { name: 'Test unsaved changes' }));

    const input = await screen.findByLabelText('Passphrase');

    expect(screen.getByText('~/.ssh/id')).toBeDefined();
    expect(input.getAttribute('type')).toBe('password');

    await user.type(input, 'guess{Enter}');
    expect((await screen.findByRole('alert')).textContent).toBe(en.passphrase.errors.wrong);

    await user.type(screen.getByLabelText('Passphrase'), 'right{Enter}');
    expect(await screen.findByText('Connected and authenticated.')).toBeDefined();
    expect(invoke).toHaveBeenCalledWith('unlock_key', { path: '~/.ssh/id', passphrase: 'right' });
    expect(JSON.stringify(invoke.mock.calls.filter(([command]) => command !== 'unlock_key'))).not.toContain('right');
    expect(save).not.toHaveBeenCalled();
});

it('does not unlock a key without a passphrase', async () => {
    const user = userEvent.setup();
    const invoke = vi.fn(() => ({ lockedIdentity: '~/.ssh/id' }));
    mockIPC(invoke);
    render(
        <Providers>
            <TestConnection revision="rev" row={0} />
        </Providers>,
    );

    await user.click(screen.getByRole('button', { name: 'Test connection' }));
    await user.click(await screen.findByRole('button', { name: 'Unlock key' }));
    expect(await screen.findByText(en.passphrase.required)).toBeDefined();
    expect(invoke).toHaveBeenCalledTimes(1);
});
