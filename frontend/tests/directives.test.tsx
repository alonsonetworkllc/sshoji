// @vitest-environment-options { "userAgent": "Macintosh" }
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { DirectiveModal } from '@/app/hosts/directives/template';
import { Providers } from '@/core/providers';

function openModal(text: string) {
    const onApply = vi.fn<(value: string) => void>();
    const onCancel = vi.fn<() => void>();
    render(
        <Providers>
            <DirectiveModal text={text} onApply={onApply} onCancel={onCancel} error={null} busy={false} />
        </Providers>,
    );
    return { user: userEvent.setup(), onApply, onCancel };
}

const button = (name: string) => screen.getByRole('button', { name });
const tab = (name: string) => screen.getByRole('tab', { name });

afterEach(cleanup);

it('lets a user enable an explained option directly without changing the final newline', async () => {
    const { user, onApply } = openModal('Host *\r\n\tUser alice');
    await user.type(screen.getByLabelText('Search directives'), 'keychain');
    expect(screen.queryByLabelText('User')).toBeNull();
    const toggle = screen.getByRole('switch', { name: 'UseKeychain', checked: false });
    expect(screen.queryByRole('button', { name: 'Add UseKeychain' })).toBeNull();
    expect(screen.getByText(/(passphrase.*keychain|keychain.*passphrase)/i)).toBeDefined();
    await user.click(toggle);
    await user.click(button('Apply changes'));
    await waitFor(() => expect(onApply).toHaveBeenCalledWith('Host *\r\n\tUser alice\r\n\tUseKeychain yes'));
});

it('types settings by keyword without converting paths, duration expressions or vendor values', async () => {
    const { user, onApply } = openModal(
        'Host server\n  compression YES # keep\n  ForwardAgent /socket\n  ConnectTimeout 2m\n  Unknown yes\n',
    );
    await user.click(screen.getByRole('switch', { name: 'compression', checked: true }));
    for (const name of ['ForwardAgent', 'ConnectTimeout', 'Unknown']) {
        expect(screen.getByRole('textbox', { name })).toBeDefined();
    }
    const timeout = screen.getByRole('textbox', { name: 'ConnectTimeout' });
    await user.clear(timeout);
    await user.type(timeout, '10m');
    const count = screen.getByRole('spinbutton', { name: 'ServerAliveCountMax' });
    await user.type(count, '3');
    await user.click(button('Apply changes'));
    await waitFor(() =>
        expect(onApply).toHaveBeenCalledWith(
            'Host server\n  compression no # keep\n  ForwardAgent /socket\n  ConnectTimeout 10m\n  Unknown yes\n  ServerAliveCountMax 3\n',
        ),
    );
});

it('accepts seconds, unit suffixes and none when setting timeouts for the first time', async () => {
    const { user, onApply } = openModal('Host box\n');
    await user.type(screen.getByLabelText('ForwardX11Timeout'), '1200');
    await user.type(screen.getByLabelText('ServerAliveInterval'), '2m');
    await user.type(screen.getByLabelText('ConnectTimeout'), 'none');
    await user.click(button('Apply changes'));
    await waitFor(() =>
        expect(onApply).toHaveBeenCalledWith(
            'Host box\n    ForwardX11Timeout 1200\n    ServerAliveInterval 2m\n    ConnectTimeout none\n',
        ),
    );
});

it('shows connection and identity directives alongside repeated values and exact text', async () => {
    const text =
        'Host reports\n  HostName server\n  User alice\n  user bob\n  IdentityFile first\n  IdentityFile second\n';
    const { user } = openModal(text);
    expect(screen.getByLabelText('HostName')).toBe(screen.getByDisplayValue('server'));
    expect(screen.getByLabelText('User 1')).toBe(screen.getByDisplayValue('alice'));
    expect(screen.getByLabelText('IdentityFile 2')).toBe(screen.getByDisplayValue('second'));
    expect(screen.getByRole('spinbutton', { name: 'Port' })).toBeDefined();
    expect(screen.getByLabelText('user 2')).toBe(screen.getByDisplayValue('bob'));
    await user.click(tab('Block text'));
    expect(screen.getByLabelText('Host block')).toBe(
        screen.getByDisplayValue(/HostName server.*User alice.*IdentityFile second/),
    );
});

it('distinguishes an explicit no from an unset directive and carries only edits through search and Block text', async () => {
    const { user, onApply } = openModal('Host box\n  User guest\n  # keep\n');
    const search = screen.getByRole('searchbox', { name: 'Search directives' });
    const compression = screen.getByRole('switch', { name: 'Compression', description: /Not set/ });
    await user.click(compression);
    await user.click(compression);
    expect(screen.getByRole('switch', { name: 'Compression', description: /\bNo\b/ })).toBe(compression);
    await user.click(screen.getByRole('switch', { name: 'BatchMode' }));
    await user.click(button('Remove BatchMode'));
    await user.type(search, 'proxyjump');
    await user.type(screen.getByLabelText('ProxyJump'), 'gateway');
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(document.activeElement).toBe(search);
    await user.type(screen.getByLabelText('Port'), '2222');
    await user.click(tab('Block text'));
    const text = 'Host box\n  User guest\n  Compression no\n  ProxyJump gateway\n  Port 2222\n  # keep\n';
    expect(screen.getByLabelText('Host block')).toBe(
        screen.getByDisplayValue(/Compression no.*ProxyJump gateway.*Port 2222/),
    );
    await user.click(tab('Fields'));
    await user.click(button('Apply changes'));
    await waitFor(() => expect(onApply).toHaveBeenCalledWith(text));
});

it.each(['remove', 'clear'])(
    'preserves proxy precedence after users %s and re-enter a pending setting',
    async (method) => {
        const { user, onApply } = openModal('Host client\n');
        const jump = screen.getByLabelText('ProxyJump');
        await user.type(jump, 'first');
        if (method === 'remove') await user.click(button('Remove ProxyJump'));
        else await user.clear(jump);
        await user.type(screen.getByLabelText('ProxyCommand'), 'relay');
        await user.type(jump, 'last');
        await user.click(button('Apply changes'));
        await waitFor(() =>
            expect(onApply).toHaveBeenCalledWith('Host client\n    ProxyCommand relay\n    ProxyJump last\n'),
        );
    },
);

it('preserves spacing, comments and unknown options while editing and removing directives', async () => {
    const { user, onApply } = openModal(
        'Host *.dev !old.dev  # shared\n\tCertificateFile = "a # key"  # keep\n  ConnectTimeout 22 # default\n  VendorOption abc\n\n',
    );
    const path = screen.getByDisplayValue('"a # key"');
    await user.clear(path);
    await user.type(path, '"b # key"');
    await user.click(button('Remove ConnectTimeout'));
    await user.type(screen.getByLabelText('VendorOption'), ' xyz');
    await user.click(button('Apply changes'));
    await waitFor(() =>
        expect(onApply).toHaveBeenCalledWith(
            'Host *.dev !old.dev  # shared\n\tCertificateFile = "b # key"  # keep\n  # default\n  VendorOption abc xyz\n\n',
        ),
    );
});

it('repeats a newly entered identity without dropping the other pending settings', async () => {
    const { user, onApply } = openModal('Host client\n');
    await user.type(screen.getByLabelText('IdentityFile'), 'first');
    await user.type(screen.getByLabelText('User'), 'alice');
    await user.click(button('Repeat IdentityFile'));
    const second = screen.getByLabelText('IdentityFile 2');
    expect(document.activeElement).toBe(second);
    await user.type(second, 'second');
    await user.click(button('Apply changes'));
    await waitFor(() =>
        expect(onApply).toHaveBeenCalledWith(
            'Host client\n    IdentityFile first\n    IdentityFile second\n    User alice\n',
        ),
    );
});

it('inserts another occurrence next to the selected one without regrouping existing lines', async () => {
    const { user, onApply } = openModal('Host client\n  CertificateFile one\n  User alice\n  CertificateFile three\n');
    await user.click(button('Repeat CertificateFile 1'));
    await user.type(screen.getByLabelText('CertificateFile 2'), 'two');
    await user.click(button('Apply changes'));
    await waitFor(() =>
        expect(onApply).toHaveBeenCalledWith(
            'Host client\n  CertificateFile one\n  CertificateFile two\n  User alice\n  CertificateFile three\n',
        ),
    );
});

it('shares one draft between the fields and block text, including commands and mixed line endings', async () => {
    const { user, onApply } = openModal('Host * !other\r\n  # retained\n  ProxyCommand runner "%h # %p"');
    await user.type(screen.getByLabelText('Host'), ' !test');
    await user.click(tab('Block text'));
    const source = screen.getByLabelText('Host block');
    expect(source).toBe(screen.getByDisplayValue(/Host \* !other !test/));
    await user.type(source, '{End}{Enter}  LocalForward 8080 localhost:80');
    await user.click(tab('Fields'));
    await user.type(screen.getByLabelText('LocalForward'), '80');
    await user.click(button('Apply changes'));
    await waitFor(() =>
        expect(onApply).toHaveBeenCalledWith(
            'Host * !other !test\r\n  # retained\n  ProxyCommand runner "%h # %p"\r\n  LocalForward 8080 localhost:8080',
        ),
    );
});

it('can fill a blank argument in block text without consuming its inline comment', async () => {
    const { user, onApply } = openModal('Host *\n  User alice\n');
    await user.click(tab('Block text'));
    const source = screen.getByLabelText('Host block');
    await user.clear(source);
    await user.paste('Host *\n  ProxyJump # login\n');
    await user.click(tab('Fields'));
    await user.type(screen.getByLabelText('ProxyJump'), 'dev');
    await user.click(button('Apply changes'));
    await waitFor(() => expect(onApply).toHaveBeenCalledWith('Host *\n  ProxyJump dev # login\n'));
});

it('keeps structural options out of the catalog and cancels without applying a draft', async () => {
    const { user, onApply, onCancel } = openModal('Host dev test\n  Include local.config\n');
    expect(screen.queryByRole('button', { name: /^(Add|Repeat|Remove) (Host|Match|Include)$/ })).toBeNull();
    await user.type(screen.getByLabelText('Host'), '*');
    await user.click(button('Cancel'));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onApply).not.toHaveBeenCalled();
});
