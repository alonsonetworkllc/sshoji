import { clearMocks } from '@tauri-apps/api/mocks';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { HostList } from '@/app/hosts/list/template';
import { useHostList } from '@/app/hosts/list/use-host-list';
import type { HostReport } from '@/app/hosts/types';
import { organizable } from '@/app/workspace/rules';
import type { Machine } from '@/app/workspace/types';
import { Providers } from '@/core/providers';
import { mockIPC, unused } from './ipc';

const files: Record<string, string> = { one: 'main', two: 'main', three: 'extra', shared: 'main', locked: 'main' };
const group = { id: 'g', name: 'Production' };
const inMenu = { hidden: true };

function report(revision: string, names: string[]): HostReport {
    return {
        revision,
        status: 'ready',
        createReason: null,
        diagnostics: [],
        blocks: names.map((name, index) => ({
            kind: 'host',
            file: `~/.ssh/${files[name]}`,
            line: index + 1,
            aliases: name === 'shared' ? ['shared', 'pair'] : [name],
            conditions: [],
            settings: [],
            readOnly: name === 'locked' ? 'incomplete' : null,
        })),
    };
}

function machine(alias: string): Machine {
    return {
        ...unused,
        id: alias,
        alias,
        file: '',
        attached: true,
        description: `About ${alias}`,
        icon: '',
        annotations: [],
        groups: alias === 'one' ? ['g'] : [],
    };
}

function HostBrowser() {
    return <HostList hosts={useHostList()} />;
}

async function openHosts() {
    const machines = Object.keys(files).map(machine);
    const sent: { command: string; args: unknown }[] = [];
    let saves = 0;

    mockIPC((command, args) => {
        switch (command) {
            case 'read_hosts':
                return report('first', ['one', 'two', 'three', 'shared', 'locked']);
            case 'read_workspace':
                return { machines, groups: [group] };
        }

        sent.push({ command, args });

        switch (command) {
            case 'preview_delete_hosts':
                return {
                    id: `preview-${saves}`,
                    file: '~/.ssh/main',
                    line: 1,
                    earlier: [],
                    diff: [{ kind: 'remove', line: 1, text: 'Host' }],
                };
            case 'save_host':
                saves++;

                return {
                    report: report('second', ['three', 'shared', 'locked']),
                    backup: '~/backup',
                    version: 1,
                    workspacePending: false,
                };
            default:
                return { machines, groups: [group] };
        }
    });

    render(
        <Providers>
            <HostBrowser />
        </Providers>,
    );

    const user = userEvent.setup();

    await screen.findByRole('button', { name: 'one' });

    async function choose(first: string, last: string) {
        await user.click(row(first));
        await user.keyboard('{Shift>}');
        await user.click(row(last));
        await user.keyboard('{/Shift}');
    }

    async function pick(name: string | RegExp) {
        await user.click(await screen.findByRole('menuitem', { name, ...inMenu }));
    }

    return { user, sent, choose, pick };
}

const row = (name: string) => screen.getByRole('button', { name });

afterEach(async () => {
    cleanup();
    await act(async () => {});
    vi.restoreAllMocks();
    clearMocks();
});

it('connects once to a host that two selected blocks declare', () => {
    const one = machine('one');
    const block = { id: 'one', icon: '', groups: [], removable: true };
    const { machines } = organizable('host', [block, block], { machines: [one, machine('two')], groups: [] });

    expect(machines).toEqual([one]);
});

it('reviews the selected hosts file by file when Delete is pressed, and skips those it cannot delete', async () => {
    const { user, sent, choose } = await openHosts();

    await choose('one', 'locked');
    await user.keyboard('{Backspace}');

    const review = await screen.findByRole('dialog', { name: 'Delete 2 hosts' });

    expect(sent).toEqual([{ command: 'preview_delete_hosts', args: { revision: 'first', rows: [0, 1] } }]);
    expect(within(review).getByText(/The next file opens for review/)).toBeDefined();

    await user.click(await within(review).findByRole('button', { name: 'Delete 2 hosts' }));

    const next = await screen.findByRole('dialog', { name: 'Delete host' });

    expect(sent.slice(1)).toEqual([
        { command: 'save_host', args: { id: 'preview-0' } },
        { command: 'preview_delete_hosts', args: { revision: 'second', rows: [0] } },
    ]);
    expect(within(next).queryByText(/The next file opens for review/)).toBeNull();

    await user.click(within(next).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(row('three')).toBeDefined();
    expect(sent).toHaveLength(3);
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeDefined();
});

it('deletes nothing when Delete is pressed in the search field or on a host it cannot delete', async () => {
    const { user, sent } = await openHosts();

    await user.type(screen.getByRole('searchbox'), 'one{Delete}{Backspace}');
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'on');
    await user.clear(screen.getByRole('searchbox'));
    await user.click(row('locked'));
    await user.keyboard('{Delete}');
    await user.click(row('shared pair'));
    await user.keyboard('{Delete}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sent).toEqual([]);
});

it('applies the menu to every selected host that can be organized', async () => {
    const { sent, choose, pick } = await openHosts();

    await choose('one', 'shared pair');
    fireEvent.contextMenu(row('two'));
    await pick('Add to favorites');
    fireEvent.contextMenu(row('two'));
    await pick('Connect to 3 hosts');
    fireEvent.contextMenu(row('two'));
    await pick('Groups');
    await pick('Production');

    const ids = ['one', 'two', 'three'];

    expect(sent).toEqual([
        { command: 'set_favorite', args: { revision: 'first', ids, favorite: true } },
        { command: 'connect_hosts', args: { revision: 'first', ids } },
        { command: 'add_group_items', args: { revision: 'first', group: 'g', kind: 'host', ids } },
    ]);
});

it('copies every selected alias on its own line', async () => {
    const { user, choose, pick } = await openHosts();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();

    await choose('one', 'shared pair');
    fireEvent.contextMenu(row('one'));
    await pick('Copy 4 aliases');
    expect(writeText).toHaveBeenCalledWith('one\ntwo\nthree\nshared pair');
    await user.keyboard('{Escape}');
});

it('keeps the menu of a row outside the selection to that row', async () => {
    const { sent, choose, pick } = await openHosts();

    await choose('one', 'two');
    fireEvent.contextMenu(row('three'));
    await pick('Delete host');
    await screen.findByRole('dialog', { name: 'Delete host' });
    expect(sent).toEqual([{ command: 'preview_delete_hosts', args: { revision: 'first', rows: [2] } }]);
});
