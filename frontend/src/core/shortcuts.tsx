import { useEffect } from 'react';
import { ObserverEngine } from '@logosdx/observer';
import { createObserverContext, type ProviderProps } from '@logosdx/react';

export interface Keypress {
    /** Every button that could answer adds itself here. */
    buttons: HTMLButtonElement[];
}

export interface Shortcuts {
    save: Keypress;
    cancel: Keypress;
    back: Keypress;
    forward: Keypress;
}

interface Binding {
    keys: string;
    matches: (event: KeyboardEvent) => boolean;
}

/** Command with a bracket or Option with an arrow. In text, Option with an arrow moves by word. */
function travels({ key, metaKey, ctrlKey, altKey, shiftKey, target }: KeyboardEvent, bracket: string, arrow: string) {
    if (ctrlKey || shiftKey) return false;

    if (metaKey) return !altKey && key === bracket;

    const typing = target instanceof Element && target.closest('input, textarea, [contenteditable="true"]');

    return altKey && key === arrow && !typing;
}

export const bindings: Record<keyof Shortcuts, Binding> = {
    save: {
        keys: 'Meta+S Control+S',
        matches: ({ key, metaKey, ctrlKey, altKey, shiftKey }) =>
            key.toLowerCase() === 's' && metaKey !== ctrlKey && !altKey && !shiftKey,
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

const engine = new ObserverEngine<Shortcuts>({ name: 'shortcuts' });
const [ShortcutContext, useShortcuts] = createObserverContext(engine);

export { useShortcuts };

function send(name: keyof Shortcuts, target: Element | null) {
    const { buttons }: Keypress = { buttons: [] };

    engine.emit(name, { buttons });

    // Without a focused form, two open edits are ambiguous, so neither is saved or discarded.
    const form = target?.closest('form');
    const [button, other] = form ? buttons.filter((entry) => form.contains(entry)) : buttons;

    if (!button || other) return false;

    button.click();

    return true;
}

function onKeyDown(event: KeyboardEvent) {
    // WebKit reports 229 for keys that belong to an input method.
    if (event.isComposing || event.keyCode === 229) return;

    const target = event.target instanceof Element ? event.target : null;

    if (bindings.save.matches(event)) {
        event.preventDefault();

        // Holding the keys must not open a review and then approve it.
        if (!event.repeat) send('save', target);
    }

    for (const name of ['back', 'forward'] as const) {
        if (!bindings[name].matches(event) || target?.closest('[role="menu"]')) continue;

        event.preventDefault();
        // The arrows also open and close folders.
        event.stopPropagation();

        if (!event.repeat) send(name, target);
    }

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
