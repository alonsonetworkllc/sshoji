import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import { Providers } from '@/core/providers';
import { createAppRouter } from '@/router';

afterEach(cleanup);

it('keeps the selected section and visible reference together across keyboard and pointer changes', async () => {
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
    expect((await screen.findByRole('tabpanel', { name: 'Hosts' })).textContent).toContain('HostName');
    expect(screen.queryByRole('tabpanel', { name: 'Keys' })).toBeNull();
});
