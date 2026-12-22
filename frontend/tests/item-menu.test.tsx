import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { ItemMenu } from '@/app/workspace/groups/item-menu';
import { IconPicker } from '@/app/workspace/organize/components/icon-picker';
import { Providers } from '@/core/providers';

const workspace = { machines: [], groups: [] };
const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
    else Reflect.deleteProperty(navigator, 'clipboard');
});

it('copies a key fingerprint only when available and offers supplied key actions', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const trash = vi.fn();
    const assign = vi.fn();
    render(
        <Providers>
            <ItemMenu
                kind="key"
                id="/keys/example"
                icon=""
                groups={[]}
                workspace={workspace}
                onChange={vi.fn()}
                fingerprint="SHA256:example"
                onTrash={trash}
                onAssign={assign}
            >
                <button>Example</button>
            </ItemMenu>
        </Providers>,
    );
    fireEvent.contextMenu(screen.getByText('Example'));
    await user.click(await screen.findByText('Copy fingerprint'));
    expect(writeText).toHaveBeenCalledWith('SHA256:example');
    fireEvent.contextMenu(screen.getByText('Example'));
    await user.click(await screen.findByText('Assign to hosts…'));
    expect(assign).toHaveBeenCalledOnce();
    fireEvent.contextMenu(screen.getByText('Example'));
    await user.click(await screen.findByText('Move to Trash…'));
    expect(trash).toHaveBeenCalledOnce();
});

it('copies a host alias without workspace metadata and never offers key actions', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(
        <Providers>
            <ItemMenu
                kind="host"
                id=""
                alias="reports"
                icon=""
                groups={[]}
                workspace={null}
                onChange={vi.fn()}
                onTrash={vi.fn()}
                onAssign={vi.fn()}
                fingerprint="SHA256:example"
            >
                <button>Reports</button>
            </ItemMenu>
        </Providers>,
    );
    fireEvent.contextMenu(screen.getByText('Reports'));
    await user.click(await screen.findByText('Copy alias'));
    expect(writeText).toHaveBeenCalledWith('reports');
    fireEvent.contextMenu(screen.getByText('Reports'));
    expect(screen.queryByText('Move to Trash…')).toBeNull();
    expect(screen.queryByText('Assign to hosts…')).toBeNull();
    expect(screen.queryByText('Copy fingerprint')).toBeNull();
});

it('does not offer unavailable key actions or fingerprint', async () => {
    render(
        <Providers>
            <ItemMenu kind="key" id="/keys/example" icon="" groups={[]} workspace={workspace} onChange={vi.fn()}>
                <button>Example</button>
            </ItemMenu>
        </Providers>,
    );
    fireEvent.contextMenu(screen.getByText('Example'));
    await screen.findByText('Copy path');
    expect(screen.queryByText('Copy fingerprint')).toBeNull();
    expect(screen.queryByText('Assign to hosts…')).toBeNull();
    expect(screen.queryByText('Move to Trash…')).toBeNull();
});

it('filters icon choices and selects a matching icon', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(
        <Providers>
            <IconPicker value="" onChange={onChange} />
        </Providers>,
    );
    await user.type(screen.getByLabelText('Search icons'), 'router');
    expect(screen.queryByLabelText('Database')).toBeNull();
    await user.click(screen.getByLabelText('Router'));
    expect(onChange).toHaveBeenCalledWith('router');
    await user.clear(screen.getByLabelText('Search icons'));
    await user.type(screen.getByLabelText('Search icons'), 'no-such-icon');
    expect(screen.getByText('No icons found.')).toBeTruthy();
});
