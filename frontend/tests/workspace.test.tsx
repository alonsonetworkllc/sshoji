import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import { Providers } from '@/core/providers';
import { createAppRouter } from '@/router';

afterEach(() => {
    cleanup();
    clearMocks();
});

it('returns from the key reference to the host browser using the sidebar', async () => {
    mockIPC((command) =>
        command === 'read_workspace'
            ? { machines: [], groups: [] }
            : { status: 'missing', revision: 'missing', createReason: null, blocks: [], diagnostics: [] },
    );
    const user = userEvent.setup();
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/'] }));
    render(
        <Providers>
            <RouterProvider router={router} />
        </Providers>,
    );

    const hosts = await screen.findByRole('tab', { name: 'Hosts' });
    await user.click(hosts);
    await user.keyboard('{ArrowDown}');
    expect((await screen.findByRole('tabpanel', { name: 'Keys' })).textContent).toContain('.pub');
    expect(screen.queryByRole('tabpanel', { name: 'Hosts' })).toBeNull();

    await user.click(hosts);
    const panel = await screen.findByRole('tabpanel', { name: 'Hosts' });
    expect(panel.contains(await screen.findByText('No SSH config found'))).toBe(true);
    expect(screen.queryByRole('tabpanel', { name: 'Keys' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'New host' }));
    await user.type(screen.getByLabelText('Alias'), 'not-saved');
    await user.click(screen.getByRole('tab', { name: 'Keys' }));
    await user.click(hosts);
    expect(await screen.findByDisplayValue('not-saved')).toBeDefined();
});
