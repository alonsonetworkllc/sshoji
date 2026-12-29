import { useState } from 'react';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { Organize } from '@/app/workspace/organize/template';
import { GroupEditor } from '@/app/workspace/groups/editor';
import { GroupFilters } from '@/app/workspace/groups/template';
import { ItemMenu } from '@/app/workspace/groups/item-menu';
import type { Machine, Workspace } from '@/app/workspace/types';
import { Providers } from '@/core/providers';
import { DataTable } from '@/components/templates/data-table/data-table';
import { RowSelection } from '@/components/templates/data-table/selection';
import { unused } from './ipc';

const host: Machine = {
    ...unused,
    id: 'm',
    alias: 'reports',
    file: 'config',
    attached: true,
    description: '',
    icon: '',
    annotations: [],
    groups: [],
};
const group = { id: 'g', name: 'Production' };
const pointerCapture = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'setPointerCapture');
const elementFromPoint = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');

function open(initial: Workspace, manage = false) {
    function Page() {
        const [workspace, setWorkspace] = useState(initial);
        return (
            <Organize
                workspace={workspace}
                machine={manage ? null : (workspace.machines[0] ?? null)}
                revision="rev"
                onChange={setWorkspace}
                onClose={vi.fn()}
            />
        );
    }
    render(
        <Providers>
            <Page />
        </Providers>,
    );
    return userEvent.setup();
}

afterEach(() => {
    cleanup();
    clearMocks();
    vi.unstubAllGlobals();
    if (pointerCapture) Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', pointerCapture);
    else Reflect.deleteProperty(HTMLElement.prototype, 'setPointerCapture');
    if (elementFromPoint) Object.defineProperty(document, 'elementFromPoint', elementFromPoint);
    else Reflect.deleteProperty(document, 'elementFromPoint');
});

it('saves overlapping memberships, description and icon for one alias', async () => {
    const groups = [group, { id: 'b', name: 'Finance' }];
    const changes = { description: 'Quarterly', icon: 'database', color: 'purple', groups: ['b', 'g'] };
    const invoke = vi.fn().mockResolvedValue({ machines: [{ ...host, ...changes }], groups });
    mockIPC(invoke);
    const user = open({ machines: [{ ...host, groups: ['b'] }], groups });
    await user.type(screen.getByLabelText('Description'), 'Quarterly');
    await user.click(screen.getByRole('button', { name: 'Icon' }));
    await user.click(screen.getByLabelText('Database'));
    await user.click(screen.getByLabelText('Purple'));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.click(screen.getByRole('button', { name: 'Groups' }));
    await user.click(screen.getByRole('checkbox', { name: 'Production' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledWith('update_machine', { revision: 'rev', id: 'm', ...changes });
    expect(screen.getByRole('button', { name: 'Groups' }).textContent).toContain('Finance');
});

it('creates, edits and removes an individually numbered annotation', async () => {
    const saved = (text: string) => ({ machines: [{ ...host, annotations: [{ number: 7, text }] }], groups: [] });
    const empty = { machines: [host], groups: [] };
    const invoke = vi
        .fn()
        .mockResolvedValueOnce(saved('First'))
        .mockResolvedValueOnce(saved('Next'))
        .mockResolvedValue(empty);
    mockIPC(invoke);
    const user = open(empty);
    await user.type(screen.getByLabelText('New annotation'), 'First');
    await user.click(screen.getByRole('button', { name: 'Add annotation' }));
    const note = await screen.findByLabelText('Annotation #7');
    expect(invoke).toHaveBeenCalledWith('save_annotation', { id: 'm', revision: 'rev', number: null, text: 'First' });
    await user.clear(note);
    await user.type(note, 'Next');
    await user.click(screen.getByRole('button', { name: /Save annotation/ }));
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledWith('save_annotation', { id: 'm', revision: 'rev', number: 7, text: 'Next' });
    await user.click(screen.getByRole('button', { name: /Delete annotation.*#7/ }));
    await user.keyboard('{Control>}s{/Control}{Escape}');
    expect(screen.queryByText('Confirm deletion')).toBeNull();
    const draft = screen.getByLabelText('New annotation');
    await user.type(draft, 'Unsaved');
    await user.click(screen.getByRole('button', { name: /Delete annotation.*#7/ }));
    await user.keyboard('{Escape}{Escape}');
    expect(screen.queryByText('Confirm deletion')).toBeNull();
    expect(draft).toHaveProperty('value', 'Unsaved');
    await user.clear(draft);
    expect(invoke).not.toHaveBeenCalledWith('delete_annotation', expect.anything());
    await user.click(screen.getByRole('button', { name: /Delete annotation.*#7/ }));
    await user.click(screen.getByText('Confirm deletion'));
    await screen.findByText('Saved');
    expect(screen.queryByLabelText('Annotation #7')).toBeNull();
    expect(invoke).toHaveBeenCalledWith('delete_annotation', { revision: 'rev', id: 'm', number: 7 });
});

it('reports a note only when it is too long, saves on Enter and keeps Shift+Enter for a new line', async () => {
    const invoke = vi.fn().mockResolvedValue({ machines: [host], groups: [] });
    mockIPC(invoke);
    const user = open({ machines: [host], groups: [] });
    const note = screen.getByLabelText('New annotation');

    await user.click(note);
    await user.keyboard('{Enter}');
    await user.tab();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(invoke).not.toHaveBeenCalled();

    fireEvent.change(note, { target: { value: 'a'.repeat(4001) } });
    expect(screen.getByRole('alert').textContent).toContain('4,000');
    fireEvent.change(note, { target: { value: `${'😀'.repeat(4000)}\n` } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.keyDown(note, { key: 'Enter', keyCode: 229 });
    expect(invoke).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(document.activeElement).toBe(note);
    expect(note).toHaveProperty('value', '');

    await user.type(note, 'One{Shift>}{Enter}{/Shift}Two{Enter}');
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledExactlyOnceWith('save_annotation', {
        id: 'm',
        revision: 'rev',
        number: null,
        text: 'One\nTwo',
    });
});

it('saves the selected annotation without losing a new draft or editing another note', async () => {
    const first = { number: 2, text: 'Owner' };
    const next = { number: 7, text: 'Hours' };
    const workspace = (text: string): Workspace => ({
        machines: [{ ...host, annotations: [first, { ...next, text }] }],
        groups: [],
    });
    const invoke = vi.fn().mockResolvedValue(workspace('Hours: 9–5'));
    mockIPC(invoke);
    const user = open(workspace(next.text));
    await user.type(screen.getByLabelText('New annotation'), 'Draft');
    await user.type(screen.getByLabelText('Annotation #7'), ': 9–5');
    await user.click(screen.getByRole('button', { name: /Save annotation.*#7/ }));
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledWith('save_annotation', {
        id: 'm',
        revision: 'rev',
        number: 7,
        text: 'Hours: 9–5',
    });
    expect(screen.getByDisplayValue('Draft')).toBeTruthy();
    expect(screen.getByDisplayValue('Owner')).toBeTruthy();
});

it('creates a scoped group with an icon and color', async () => {
    const onChange = vi.fn();
    render(
        <Providers>
            <GroupEditor group={null} close={vi.fn()} onChange={onChange} />
        </Providers>,
    );
    const user = userEvent.setup();

    expect(screen.getByRole('switch', { name: 'Hosts', checked: true })).toBeDefined();
    expect(screen.getByRole('switch', { name: 'Keys', checked: true })).toBeDefined();
    await user.type(screen.getByLabelText('Group name'), 'Production');
    await user.click(screen.getByLabelText('Red'));
    await user.click(screen.getByLabelText('Database'));
    await user.click(screen.getByLabelText('Keys'));
    await user.click(screen.getByText('Save group'));

    expect(onChange).toHaveBeenCalledWith(
        {
            type: 'save_group',
            id: null,
            name: 'Production',
            color: 'red',
            icon: 'database',
            hosts: true,
            keys: false,
        },
        expect.any(Function),
    );
});

it('preserves edited scopes when saving a group', async () => {
    const onChange = vi.fn();
    render(
        <Providers>
            <GroupEditor group={{ ...group, hosts: false, keys: true }} close={vi.fn()} onChange={onChange} />
        </Providers>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByLabelText('Hosts'));
    await user.click(screen.getByLabelText('Keys'));
    await user.click(screen.getByText('Save group'));
    expect(onChange).toHaveBeenCalledWith(
        {
            type: 'save_group',
            id: 'g',
            name: 'Production',
            color: '',
            icon: '',
            hosts: true,
            keys: false,
        },
        expect.any(Function),
    );
});

it('requires at least one group scope', async () => {
    const onChange = vi.fn();
    render(
        <Providers>
            <GroupEditor group={group} close={vi.fn()} onChange={onChange} />
        </Providers>,
    );
    const user = userEvent.setup();

    await user.click(screen.getByLabelText('Hosts'));
    await user.click(screen.getByLabelText('Keys'));
    expect(screen.getByText('Choose Hosts, Keys, or both.')).toBeTruthy();
    expect(screen.getByText('Save group').hasAttribute('disabled')).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
});

it.each(['host', 'key'] as const)(
    'drops a %s without losing existing memberships or intercepting file drops',
    (kind) => {
        const onChange = vi.fn();
        const workspace: Workspace = {
            machines: [{ ...host, groups: ['b'] }],
            keys: [{ path: 'm', icon: 'cloud', groups: ['b'] }],
            groups: [group, { id: 'b', name: 'Finance' }],
        };
        Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { configurable: true, value: vi.fn() });
        vi.stubGlobal('PointerEvent', MouseEvent);
        const hitTest = vi.fn();
        Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hitTest });

        render(
            <Providers>
                <GroupFilters workspace={workspace} kind={kind} selected="" onSelect={vi.fn()} onChange={onChange} />
                <ItemMenu kind={kind} id="m" icon="" groups={['b']} workspace={workspace} onChange={onChange}>
                    <button type="button">reports</button>
                </ItemMenu>
            </Providers>,
        );
        const target = screen.getByText('Production');
        hitTest.mockReturnValue(target);
        const source = screen.getByText('reports');
        fireEvent.pointerDown(source, { button: 0, clientX: 10, clientY: 10 });
        fireEvent.pointerMove(source, { button: 0, clientX: 30, clientY: 10 });
        expect(target.closest('[data-drop]')).not.toBeNull();
        fireEvent.pointerUp(source, { button: 0, clientX: 30, clientY: 10 });
        expect(target.closest('[data-drop]')).toBeNull();
        expect(onChange).toHaveBeenCalledWith({ type: 'add_group_items', group: 'g', kind, ids: ['m'] });
    },
);

it.each([
    [1, 1, undefined],
    [2, 2, '2'],
    [3, 3, '3'],
    [4, 4, '4'],
    [9, 4, '9'],
])('holds %i dragged items under the pointer as %i cards', (items, cards, badge) => {
    const ids = Array.from({ length: items }, (_, index) => `m${index}`);
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: vi.fn() });
    Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { configurable: true, value: vi.fn() });
    vi.stubGlobal('PointerEvent', MouseEvent);

    render(
        <Providers>
            <RowSelection.Provider value={{ register: () => () => {}, items: () => ids }}>
                <ItemMenu
                    kind="host"
                    id="m"
                    icon=""
                    groups={[]}
                    workspace={{ machines: [host], groups: [group] }}
                    onChange={vi.fn()}
                >
                    <button type="button">reports</button>
                </ItemMenu>
            </RowSelection.Provider>
        </Providers>,
    );
    const source = screen.getByText('reports');
    fireEvent.pointerDown(source, { button: 0, clientX: 180, clientY: 30 });
    fireEvent.pointerMove(source, { clientX: 300, clientY: 200 });

    const preview = document.querySelector<HTMLElement>('.drag-preview');
    expect(preview?.style.transform).toBe('translate(300px, 200px)');
    expect(preview?.querySelectorAll('.drag-card')).toHaveLength(cards);
    expect(preview?.querySelector('.count')?.textContent).toBe(badge);
    fireEvent.pointerCancel(source);
});

it('drags the visible shift-selected rows together and cleans up a cancelled preview', () => {
    const onChange = vi.fn();
    const machines = ['one', 'two', 'three'].map((id) => ({ ...host, id, alias: id }));
    const workspace: Workspace = { machines, groups: [group] };
    const hitTest = vi.fn();
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hitTest });
    Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { configurable: true, value: vi.fn() });
    vi.stubGlobal('PointerEvent', MouseEvent);

    render(
        <Providers>
            <GroupFilters workspace={workspace} kind="host" selected="" onSelect={vi.fn()} onChange={onChange} />
            <DataTable
                data={machines}
                columns={[{ accessorKey: 'alias', enableGlobalFilter: true }]}
                search="Search hosts"
                placeholder="Search"
                empty="Empty"
                of="of"
                selectedLabel="selected"
                identify={(item) => item.id}
                name={(item) => item.alias}
                detail={(item) => item.alias}
                wrapRow={(item, button) => (
                    <ItemMenu kind="host" id={item.id} icon="" groups={[]} workspace={workspace} onChange={onChange}>
                        {button}
                    </ItemMenu>
                )}
            />
        </Providers>,
    );
    const first = screen.getByRole('button', { name: 'one' });
    const last = screen.getByRole('button', { name: 'three' });

    hitTest.mockReturnValue(screen.getByText('Production'));
    fireEvent.click(first);
    fireEvent.pointerDown(last, { button: 0, shiftKey: true, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(last, { clientX: 30, clientY: 10 });
    expect(document.querySelector('.drag-preview .count')?.textContent).toBe('3');
    fireEvent.pointerUp(last, { clientX: 30, clientY: 10 });
    expect(onChange).toHaveBeenCalledWith({
        type: 'add_group_items',
        group: 'g',
        kind: 'host',
        ids: ['one', 'two', 'three'],
    });

    onChange.mockClear();
    fireEvent.click(first);
    fireEvent.click(last, { shiftKey: true });
    const source = screen.getByRole('button', { name: 'two' });
    expect(source.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('3 selected')).toBeDefined();
    const target = screen.getByText('Production');

    hitTest.mockReturnValue(target);
    fireEvent.pointerDown(source, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(source, { clientX: 30, clientY: 10 });
    expect(document.querySelector('.drag-preview')?.textContent).toContain('3');
    fireEvent.pointerCancel(source);
    expect(document.querySelector('.drag-preview')).toBeNull();
    expect(target.closest('[data-drop]')).toBeNull();

    fireEvent.pointerDown(source, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(source, { clientX: 30, clientY: 10 });
    fireEvent.pointerUp(source, { clientX: 30, clientY: 10 });
    expect(onChange).toHaveBeenCalledWith({
        type: 'add_group_items',
        group: 'g',
        kind: 'host',
        ids: ['one', 'two', 'three'],
    });

    onChange.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'three' }), { ctrlKey: true });
    expect(screen.getByRole('button', { name: 'three' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.pointerDown(source, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(source, { clientX: 30, clientY: 10 });
    fireEvent.pointerUp(source, { clientX: 30, clientY: 10 });
    expect(onChange).toHaveBeenCalledWith({ type: 'add_group_items', group: 'g', kind: 'host', ids: ['one', 'two'] });

    fireEvent.click(source);
    fireEvent.click(screen.getByRole('button', { name: 'three' }), { shiftKey: true });
    fireEvent.input(screen.getByRole('searchbox', { name: 'Search hosts' }), { target: { value: 'o' } });
    expect(screen.getByRole('button', { name: 'one' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('region', { name: 'two' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'three' })).toBeNull();
    expect(screen.getByText('2 of 3')).toBeDefined();
});

it('removes an item from its active group via context menu', async () => {
    const onChange = vi.fn();
    const workspace: Workspace = { machines: [{ ...host, groups: ['g'] }], groups: [group] };
    render(
        <Providers>
            <ItemMenu
                kind="host"
                id="m"
                icon=""
                groups={['g']}
                workspace={workspace}
                onChange={onChange}
                activeGroup="g"
            >
                <button type="button">reports</button>
            </ItemMenu>
        </Providers>,
    );
    fireEvent.contextMenu(screen.getByText('reports'));
    await userEvent.setup().click(await screen.findByText('Remove from Production'));
    expect(onChange).toHaveBeenCalledWith({ type: 'remove_group_items', group: 'g', kind: 'host', ids: ['m'] });
});

it('offers only empty targets and keeps detached notes visible on failure', async () => {
    const invoke = vi.fn().mockRejectedValue('stale');
    mockIPC(invoke);
    const user = open(
        {
            machines: [
                host,
                { ...host, id: 'busy', alias: 'used', icon: 'server' },
                { ...host, id: 'old', attached: false, alias: 'before', annotations: [{ number: 1, text: 'Keep me' }] },
            ],
            groups: [],
        },
        true,
    );
    expect(screen.queryByRole('option', { name: /used/ })).toBeNull();
    await user.selectOptions(screen.getByRole('combobox'), 'm');
    await user.click(screen.getByText('Reassign'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/reload/i);
    expect(screen.getByText('Keep me')).toBeTruthy();
    expect(invoke).toHaveBeenCalledWith('reassign_machine', { revision: 'rev', id: 'old', target: 'm' });
});

it('moves notes to a host that was only connected to, not to one with a star or a port forward', () => {
    const forwards = [
        {
            listenPort: 5432,
            targetHost: 'localhost',
            targetPort: 5432,
            label: '',
            openToNetwork: false,
            favorite: false,
        },
    ];

    open(
        {
            machines: [
                { ...host, id: 'c', alias: 'connected', lastConnected: 1 },
                { ...host, id: 's', alias: 'starred', favorite: true },
                { ...host, id: 'f', alias: 'forwarded', forwards },
                { ...host, id: 'old', attached: false, alias: 'before', description: 'Payroll' },
            ],
            groups: [],
        },
        true,
    );
    expect(screen.getByRole('option', { name: /connected/ })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /starred|forwarded/ })).toBeNull();
});

it('removes one port forward of an unlinked host to free its port', async () => {
    const [first, second] = [5432, 6379].map((port) => ({
        listenPort: port,
        targetHost: 'localhost',
        targetPort: port,
        label: '',
        openToNetwork: false,
        favorite: false,
    }));
    const old = { ...host, id: 'old', attached: false, alias: 'before', forwards: [first!, second!] };
    const invoke = vi.fn().mockResolvedValue({ machines: [host, { ...old, forwards: [second!] }], groups: [] });

    mockIPC(invoke);

    const user = open({ machines: [host, old], groups: [] }, true);

    await user.click(screen.getByRole('button', { name: 'Remove port forward 5432' }));
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledWith('delete_forward', { revision: 'rev', id: 'old', listenPort: 5432 });
    expect(screen.queryByText(/localhost:5432/)).toBeNull();
    expect(screen.getAllByText('localhost:6379')).toHaveLength(2);
});

it('removes the saved details of an unlinked host only after confirmation', async () => {
    const old = { ...host, id: 'old', attached: false, alias: 'before', groups: ['g'] };
    const invoke = vi.fn().mockResolvedValue({ machines: [host], groups: [] });

    mockIPC(invoke);

    const user = open({ machines: [old], groups: [{ id: 'g', name: 'Work' }] }, true);

    await user.click(screen.getByRole('button', { name: 'Remove saved details' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(invoke).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Remove saved details' }));

    const dialog = await screen.findByRole('dialog', { name: /before/ });

    await user.click(within(dialog).getByRole('button', { name: 'Remove saved details' }));
    await screen.findByText('Saved');
    expect(invoke).toHaveBeenCalledWith('delete_machine', { revision: 'rev', id: 'old' });
    expect(screen.queryByText('before')).toBeNull();
});

it('requires a destination before moving detached data and retires the old entry on success', async () => {
    const old = { ...host, id: 'old', alias: 'previous', attached: false, description: 'Payroll' };
    const invoke = vi.fn().mockResolvedValue({ machines: [{ ...host, description: old.description }], groups: [] });
    mockIPC(invoke);
    const user = open({ machines: [host, old], groups: [] }, true);
    await user.click(screen.getByText('Reassign'));
    await screen.findByRole('alert');
    expect(invoke).not.toHaveBeenCalled();
    await user.selectOptions(screen.getByRole('combobox'), 'm');
    await user.click(screen.getByText('Reassign'));
    await screen.findByText('Saved');
    expect(screen.queryByText('previous')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
});
