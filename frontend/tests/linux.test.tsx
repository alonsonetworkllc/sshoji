// @vitest-environment-options { "userAgent": "X11; Linux x86_64" }
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { DirectiveModal } from '@/app/hosts/directives/template';
import type { Settings } from '@/app/workspace/types';
import { SettingsButton } from '@/app/workspace/settings/template';
import { Providers } from '@/core/providers';
import { settings as saved } from './ipc';

const locales = import.meta.glob('../src/app/**/locales/*.ts', { eager: true });

function texts(value: unknown): string[] {
    if (typeof value === 'string') return [value];

    return value && typeof value === 'object' ? Object.values(value).flatMap(texts) : [];
}

function openSettings(terminals: Settings['terminals']) {
    render(
        <Providers>
            <SettingsButton
                settings={{
                    settings: { ...saved, terminal: terminals[0] ?? null, terminals },
                    failed: false,
                    save: vi.fn(),
                    opened: 'settings' as const,
                    open: vi.fn(),
                    close: vi.fn(),
                }}
            />
        </Providers>,
    );
}

afterEach(cleanup);

it('never tells a Linux user about a Mac, Finder or a macOS terminal to install', () => {
    const all = texts(locales);

    expect(all).toContain('This computer');
    expect(all).toContain('Este ordenador');
    expect(all).toContain('Show in folder');
    expect(all.filter((text) => /\bMac\b|Finder|Warp o/.test(text))).toEqual([]);
});

it('names the Linux terminals in Settings', () => {
    openSettings(['system', 'gnomeConsole', 'konsole']);
    expect(screen.getByRole('radio', { name: 'System default' })).toHaveProperty('checked', true);
    expect(screen.getByRole('radio', { name: 'GNOME Console' })).toBeDefined();
    expect(screen.getByRole('radio', { name: 'Konsole' })).toBeDefined();
});

it('suggests a Linux terminal when none is installed', () => {
    openSettings([]);
    expect(screen.getByRole('status').textContent).toContain('GNOME Terminal');
});

it('does not offer UseKeychain, which only the ssh of macOS accepts, but keeps a saved one', async () => {
    const view = (text: string) => (
        <Providers>
            <DirectiveModal text={text} onApply={vi.fn()} onCancel={vi.fn()} error={null} busy={false} />
        </Providers>
    );
    const { unmount } = render(view('Host web\n'));

    await userEvent.type(screen.getByLabelText('Search directives'), 'keychain');
    expect(screen.queryByRole('switch', { name: 'UseKeychain' })).toBeNull();
    unmount();

    render(view('Host web\n  UseKeychain yes\n'));
    expect(screen.getByRole('switch', { name: 'UseKeychain', checked: true })).toBeDefined();
});
