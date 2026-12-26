import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { IconButton } from '@/components/ui/button/icon-button';
import { Providers } from '@/core/providers';

afterEach(cleanup);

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
    // jsdom treats manual popovers as hidden even when the SDK opens them.
    const shown = () =>
        screen
            .queryAllByRole('tooltip', { hidden: true })
            .filter((node) => node.hasAttribute('data-open'))
            .map((node) => node.textContent);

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
