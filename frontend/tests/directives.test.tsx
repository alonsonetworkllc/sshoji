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

it('finds unused options and adds a focused field without changing the final newline', async () => {
    const { user, onApply } = openModal('Host *\r\n\tUser alice');
    await user.type(screen.getByLabelText('Search directives'), 'keychain');
    expect(screen.queryByLabelText('User')).toBeNull();
    await user.click(button('Add UseKeychain'));
    expect(document.activeElement).toBe(screen.getByLabelText('UseKeychain'));
    await user.keyboard('yes');
    await user.click(button('Apply changes'));
    await waitFor(() => expect(onApply).toHaveBeenCalledWith('Host *\r\n\tUser alice\r\n\tUseKeychain yes'));
});

it('preserves spacing, comments and unknown options while editing and removing directives', async () => {
    const { user, onApply } = openModal(
        'Host *.dev !old.dev  # shared\n\tIdentityFile = "a # key"  # keep\n  Port 22 # default\n  VendorOption abc\n\n',
    );
    const path = screen.getByDisplayValue('"a # key"');
    await user.clear(path);
    await user.type(path, '"b # key"');
    await user.click(button('Remove Port'));
    await user.type(screen.getByLabelText('VendorOption'), ' xyz');
    await user.click(button('Apply changes'));
    await waitFor(() =>
        expect(onApply).toHaveBeenCalledWith(
            'Host *.dev !old.dev  # shared\n\tIdentityFile = "b # key"  # keep\n  # default\n  VendorOption abc xyz\n\n',
        ),
    );
});

it('inserts another occurrence next to the selected one without regrouping existing lines', async () => {
    const { user, onApply } = openModal('Host client\n  IdentityFile one\n  User alice\n  IdentityFile three\n');
    await user.click(button('Repeat IdentityFile 1'));
    await user.type(screen.getByLabelText('IdentityFile 2'), 'two');
    await user.click(button('Apply changes'));
    await waitFor(() =>
        expect(onApply).toHaveBeenCalledWith(
            'Host client\n  IdentityFile one\n  IdentityFile two\n  User alice\n  IdentityFile three\n',
        ),
    );
});

it('shares one draft between the fields and block text, including commands and mixed line endings', async () => {
    const { user, onApply } = openModal('Host *\r\n  # retained\n  ProxyCommand runner "%h # %p"');
    await user.type(screen.getByLabelText('Host'), ' !test');
    await user.click(tab('Block text'));
    const source = screen.getByLabelText('Host block');
    expect(source).toBe(screen.getByDisplayValue(/Host \* !test/));
    await user.type(source, '{End}{Enter}  LocalForward 8080 localhost:80');
    await user.click(tab('Fields'));
    await user.type(screen.getByLabelText('LocalForward'), '80');
    await user.click(button('Apply changes'));
    await waitFor(() =>
        expect(onApply).toHaveBeenCalledWith(
            'Host * !test\r\n  # retained\n  ProxyCommand runner "%h # %p"\r\n  LocalForward 8080 localhost:8080',
        ),
    );
});

it('can fill a blank argument in block text without consuming its inline comment', async () => {
    const { user, onApply } = openModal('Host *\n  User alice\n');
    await user.click(tab('Block text'));
    const source = screen.getByLabelText('Host block');
    await user.clear(source);
    await user.paste('Host *\n  User # login\n');
    await user.click(tab('Fields'));
    await user.type(screen.getByLabelText('User'), 'dev');
    await user.click(button('Apply changes'));
    await waitFor(() => expect(onApply).toHaveBeenCalledWith('Host *\n  User dev # login\n'));
});

it('keeps structural options out of the catalog and cancels without applying a draft', async () => {
    const { user, onApply, onCancel } = openModal('Host dev\n  Include local.config\n');
    expect(screen.queryByRole('button', { name: /^(Add|Repeat|Remove) (Host|Match|Include)$/ })).toBeNull();
    await user.type(screen.getByLabelText('Host'), '*');
    await user.click(button('Cancel'));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onApply).not.toHaveBeenCalled();
});
