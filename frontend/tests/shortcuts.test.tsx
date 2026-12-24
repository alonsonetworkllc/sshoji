import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { Providers } from '@/core/providers';

afterEach(cleanup);

function Editor({ name, save, cancel, busy }: { name: string; save: () => void; cancel: () => void; busy?: boolean }) {
    return (
        <form>
            <input aria-label={name} />
            <ShortcutButton shortcut="cancel" type="button" disabled={busy} onClick={cancel}>
                Cancel
            </ShortcutButton>
            <ShortcutButton shortcut="save" type="button" disabled={busy} onClick={save}>
                Save
            </ShortcutButton>
        </form>
    );
}

function calls() {
    return { save: vi.fn(), cancel: vi.fn() };
}

it('acts only on the edit that has focus, and on none when two are open without focus', async () => {
    const [first, second] = [calls(), calls()];
    const user = userEvent.setup();
    render(
        <Providers>
            <Editor name="First" {...first} />
            <Editor name="Second" {...second} />
        </Providers>,
    );
    await user.click(screen.getByLabelText('Second'));
    await user.keyboard('{Control>}s{/Control}{Meta>}s{/Meta}{Escape}');
    expect(second.save).toHaveBeenCalledTimes(2);
    expect(second.cancel).toHaveBeenCalledTimes(1);
    expect(first.save).not.toHaveBeenCalled();
    await user.click(document.body);
    await user.keyboard('{Control>}s{/Control}');
    expect(first.save).not.toHaveBeenCalled();
    expect(second.save).toHaveBeenCalledTimes(2);
});

it('does not save or discard another edit when the focused one has nothing to save or cancel', async () => {
    const other = calls();
    const user = userEvent.setup();
    render(
        <Providers>
            <Editor name="Other" {...other} />
            <Editor name="Unchanged" {...calls()} busy />
        </Providers>,
    );
    await user.click(screen.getByLabelText('Unchanged'));
    await user.keyboard('{Control>}s{/Control}{Escape}');
    expect(other.save).not.toHaveBeenCalled();
    expect(other.cancel).not.toHaveBeenCalled();
    await user.click(document.body);
    await user.keyboard('{Escape}');
    expect(other.cancel).toHaveBeenCalledTimes(1);
});

it('ignores held keys, input methods, other combinations and disabled buttons', () => {
    const idle = calls();
    const busy = calls();
    const { rerender } = render(
        <Providers>
            <Editor name="Idle" {...idle} />
        </Providers>,
    );
    fireEvent.keyDown(document.body, { key: 's', ctrlKey: true, repeat: true });
    fireEvent.keyDown(document.body, { key: 's', ctrlKey: true, shiftKey: true });
    fireEvent.keyDown(document.body, { key: 's' });
    fireEvent.keyDown(document.body, { key: 'Escape', isComposing: true });
    expect(idle.save).not.toHaveBeenCalled();
    expect(idle.cancel).not.toHaveBeenCalled();
    rerender(
        <Providers>
            <Editor name="Busy" {...busy} busy />
        </Providers>,
    );
    // The webview must never open its own Save dialog.
    expect(fireEvent.keyDown(document.body, { key: 's', metaKey: true })).toBe(false);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(busy.save).not.toHaveBeenCalled();
    expect(busy.cancel).not.toHaveBeenCalled();
});

it('leaves Escape in a search field to the search', () => {
    const edit = calls();
    render(
        <Providers>
            <input type="search" />
            <Editor name="Edit" {...edit} />
        </Providers>,
    );
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });
    expect(edit.cancel).not.toHaveBeenCalled();
});

it('leaves an edit behind an open dialog alone', () => {
    const behind = calls();
    const dialog = calls();
    render(
        <Providers>
            <Editor name="Behind" {...behind} />
            <div role="dialog">
                <Editor name="Dialog" {...dialog} />
            </div>
        </Providers>,
    );
    fireEvent.keyDown(document.body, { key: 's', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(dialog.save).toHaveBeenCalledTimes(1);
    expect(behind.save).not.toHaveBeenCalled();
    expect(behind.cancel).not.toHaveBeenCalled();
});
