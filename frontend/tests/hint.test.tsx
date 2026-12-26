import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { IconButton } from '@/components/ui/button/icon-button';
import { Providers } from '@/core/providers';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

// jsdom treats manual popovers as hidden even when the SDK opens them.
const shown = () =>
    screen
        .queryAllByRole('tooltip', { hidden: true })
        .filter((node) => node.hasAttribute('data-open'))
        .map((node) => node.textContent);

function Rows() {
    const [names, setNames] = useState(['first', 'second']);

    return names.map((name) => (
        <IconButton
            key={name}
            label={`Remove ${name}`}
            onClick={() => setNames((all) => all.filter((other) => other !== name))}
        >
            ×
        </IconButton>
    ));
}

it('still shows the next hint after a pressed button leaves the page', async () => {
    const user = userEvent.setup();

    render(
        <Providers>
            <Rows />
        </Providers>,
    );
    await user.hover(screen.getByRole('button', { name: 'Remove first' }));
    await waitFor(() => expect(shown()).toEqual(['Remove first']));
    await user.click(screen.getByRole('button', { name: 'Remove first' }));
    await waitFor(() => expect(shown()).toEqual([]));
    await user.hover(screen.getByRole('button', { name: 'Remove second' }));
    await waitFor(() => expect(shown()).toEqual(['Remove second']));
});

it('waits a second before every hint, and shows none if the pointer leaves first', async () => {
    // The testing library waits on timers itself, so the clock must also move on its own.
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const pass = (time: number) => act(() => vi.advanceTimersByTimeAsync(time));

    render(
        <Providers>
            <Rows />
        </Providers>,
    );

    const first = screen.getByRole('button', { name: 'Remove first' });

    await user.hover(first);
    await pass(900);
    await user.unhover(first);
    await pass(2000);
    expect(shown()).toEqual([]);

    await user.hover(first);
    await pass(900);
    expect(shown()).toEqual([]);
    await pass(200);
    expect(shown()).toEqual(['Remove first']);

    // Moving on from an open hint waits again.
    await user.hover(screen.getByRole('button', { name: 'Remove second' }));
    await pass(900);
    expect(shown()).toEqual([]);
    await pass(200);
    expect(shown()).toEqual(['Remove second']);
});
