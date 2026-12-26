import { useEffect } from 'react';
import { ObserverEngine } from '@logosdx/observer';
import { createObserverContext, type ProviderProps } from '@logosdx/react';
import { formatShortcut } from '@ui-sdk/react/shortcuts';

export interface Keypress {
    /** Every button that could answer adds itself here. */
    buttons: HTMLButtonElement[];
}

export interface Shortcuts {
    save: Keypress;
    cancel: Keypress;
    new: Keypress;
    reload: Keypress;
    undo: Keypress;
    back: Keypress;
    forward: Keypress;
}

interface Binding {
    keys: string;
    matches: (event: KeyboardEvent) => boolean;
}

function inText(target: EventTarget | null) {
    return target instanceof Element && !!target.closest('input, textarea, [contenteditable="true"]');
}

/** Command with a bracket or Option with an arrow. In text, Option with an arrow moves by word. */
function travels({ key, metaKey, ctrlKey, altKey, shiftKey, target }: KeyboardEvent, bracket: string, arrow: string) {
    if (ctrlKey || shiftKey) return false;

    if (metaKey) return !altKey && key === bracket;

    return altKey && key === arrow && !inText(target);
}

function command({ key, metaKey, ctrlKey, altKey, shiftKey }: KeyboardEvent, letter: string) {
    return key.toLowerCase() === letter && metaKey !== ctrlKey && !altKey && !shiftKey;
}

export const bindings: Record<keyof Shortcuts, Binding> = {
    save: {
        keys: 'Meta+S Control+S',
        matches: (event) => command(event, 's'),
    },
    new: {
        keys: 'Meta+N Control+N',
        matches: (event) => command(event, 'n'),
    },
    reload: {
        keys: 'Meta+R Control+R',
        matches: (event) => command(event, 'r'),
    },
    undo: {
        keys: 'Meta+Z Control+Z',
        // Text fields keep their own undo.
        matches: (event) => command(event, 'z') && !inText(event.target),
    },
    cancel: {
        keys: 'Escape',
        matches: ({ key, metaKey, ctrlKey, altKey, shiftKey }) =>
            key === 'Escape' && !metaKey && !ctrlKey && !altKey && !shiftKey,
    },
    back: {
        keys: 'Meta+[ Alt+ArrowLeft',
        matches: (event) => travels(event, '[', 'ArrowLeft'),
    },
    forward: {
        keys: 'Meta+] Alt+ArrowRight',
        matches: (event) => travels(event, ']', 'ArrowRight'),
    },
};

const apple = /Mac|iPhone|iPad/.test(navigator.userAgent);

/** The key combinations to show for this device. */
export function keysFor(name: keyof Shortcuts) {
    return bindings[name].keys
        .split(' ')
        .filter((keys) => !keys.startsWith(apple ? 'Control+' : 'Meta+'))
        .map((keys) => formatShortcut(keys, apple));
}

const commands: (keyof Shortcuts)[] = ['save', 'new', 'reload'];
const travel: (keyof Shortcuts)[] = ['back', 'forward'];

const engine = new ObserverEngine<Shortcuts>({ name: 'shortcuts' });
const [ShortcutContext, useShortcuts] = createObserverContext(engine);

export { useShortcuts };

function send(name: keyof Shortcuts, target: Element | null) {
    const { buttons }: Keypress = { buttons: [] };

    engine.emit(name, { buttons });

    // Without a focused form, two open edits are ambiguous, so neither is saved or discarded.
    const form = name === 'save' || name === 'cancel' ? target?.closest('form') : null;
    const [button, other] = form ? buttons.filter((entry) => form.contains(entry)) : buttons;

    if (!button || other) return false;

    button.click();

    return true;
}

function onKeyDown(event: KeyboardEvent) {
    // WebKit reports 229 for keys that belong to an input method.
    if (event.isComposing || event.keyCode === 229) return;

    const target = event.target instanceof Element ? event.target : null;

    const menu = target?.closest('[role="menu"]');

    for (const name of commands) {
        if (!bindings[name].matches(event)) continue;

        // The webview must not reload the app or open its own dialogs.
        event.preventDefault();

        // Holding the keys must not open a review and then approve it.
        if (!event.repeat && !menu) send(name, target);
    }

    for (const name of travel) {
        if (!bindings[name].matches(event) || menu) continue;

        event.preventDefault();
        // The arrows also open and close folders.
        event.stopPropagation();

        if (!event.repeat) send(name, target);
    }

    if (bindings.undo.matches(event) && !menu && !event.repeat && send('undo', target)) event.preventDefault();

    // Open dialogs and menus close themselves on Escape.
    if (!bindings.cancel.matches(event) || event.repeat) return;

    if (document.querySelector('[role="dialog"]') || target?.closest('[role="menu"], input[type="search"]')) return;

    if (send('cancel', target)) event.preventDefault();
}

export function ShortcutProvider({ children }: ProviderProps) {
    useEffect(() => {
        // Capture runs before a dialog or menu closes and hides that it was open.
        window.addEventListener('keydown', onKeyDown, true);

        return () => window.removeEventListener('keydown', onKeyDown, true);
    }, []);

    return <ShortcutContext>{children}</ShortcutContext>;
}
