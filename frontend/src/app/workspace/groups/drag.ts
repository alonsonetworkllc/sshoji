import { useContext, useEffect, useRef, type PointerEvent, type MouseEvent } from 'react';
import { RowSelection } from '@/components/templates/data-table/selection';
import './drag.scss';

type Item = { kind: 'host' | 'key'; ids: string[] };

const maxCards = 4;

const targets = new WeakMap<Element, (item: Item) => void>();

export function registerDropTarget(element: Element | null, accept: (item: Item) => void) {
    if (element) targets.set(element, accept);
}

function targetAt(x: number, y: number) {
    let element = document.elementFromPoint(x, y);

    while (element && !targets.has(element)) element = element.parentElement;

    return element;
}

function createPreview(button: Element | null, count: number, fallback: string) {
    const preview = document.createElement('div');
    const front = document.createElement('div');
    const icon = button?.querySelector('svg');
    const label = document.createElement('span');

    preview.className = 'drag-preview';
    preview.setAttribute('aria-hidden', 'true');

    for (let card = Math.min(count, maxCards); card > 1; card--) {
        const back = document.createElement('div');

        back.className = 'drag-card';
        preview.append(back);
    }

    front.className = 'drag-card';

    if (icon) front.append(icon.cloneNode(true));

    label.textContent = button?.getAttribute('aria-label') || button?.textContent || fallback;
    front.append(label);

    if (count > 1) {
        const badge = document.createElement('span');

        badge.className = 'count';
        badge.textContent = String(count);
        front.append(badge);
    }

    preview.append(front);

    return preview;
}

// The preview is smaller than the row, so keep the grab point as a fraction of its size.
function grabPoint(button: Element, x: number, y: number) {
    const row = button.getBoundingClientRect();

    if (!row.width || !row.height) return { x: 0, y: 0 };

    return { x: (x - row.left) / row.width, y: (y - row.top) / row.height };
}

// WKWebView sends native drags to the file importer. Keep internal moves in the page.
export function usePointerDrag(kind: Item['kind'], id: string, disabled: boolean) {
    const selection = useContext(RowSelection);

    const pointer = useRef<{
        id: number;
        x: number;
        y: number;
        dragging: boolean;
        target: Element | null;
        preview: HTMLElement | null;
        grab: { x: number; y: number };
        ids: string[];
    } | null>(null);

    const suppressClick = useRef(false);

    useEffect(() => {
        if (disabled || !id || !selection) return;

        return selection.register(kind, id);
    }, [selection, kind, id, disabled]);

    function clear() {
        pointer.current?.target?.removeAttribute('data-drop');
        pointer.current?.preview?.remove();
        pointer.current = null;
    }

    useEffect(() => clear, []);

    function onPointerDown(event: PointerEvent<HTMLDivElement>) {
        if (disabled || event.button !== 0 || !(event.target instanceof Element)) return;

        const button = event.target.closest('button');

        if (!button) return;

        suppressClick.current = false;
        button.setPointerCapture?.(event.pointerId);
        pointer.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            dragging: false,
            target: null,
            preview: null,
            grab: grabPoint(button, event.clientX, event.clientY),
            ids: selection?.items(kind, id, event.shiftKey) ?? [id],
        };
    }

    function onPointerMove(event: PointerEvent<HTMLDivElement>) {
        const start = pointer.current;

        if (!start || start.id !== event.pointerId) return;

        if (!start.dragging && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8) return;

        if (!start.dragging) {
            start.dragging = true;

            const button = event.target instanceof Element ? event.target.closest('button') : null;

            start.preview = createPreview(button, start.ids.length, id);
            document.body.append(start.preview);
            start.grab.x *= start.preview.offsetWidth;
            start.grab.y *= start.preview.offsetHeight;
        }

        if (start.preview)
            start.preview.style.transform = `translate(${event.clientX - start.grab.x}px, ${event.clientY - start.grab.y}px)`;

        const target = targetAt(event.clientX, event.clientY);

        if (target === start.target) return;

        start.target?.removeAttribute('data-drop');
        target?.setAttribute('data-drop', '');
        start.target = target;
    }

    function onPointerUp(event: PointerEvent<HTMLDivElement>) {
        const start = pointer.current;

        if (!start || start.id !== event.pointerId) return;

        clear();

        if (!start.dragging || disabled) return;

        suppressClick.current = true;

        const target = targetAt(event.clientX, event.clientY);

        if (target) targets.get(target)?.({ kind, ids: start.ids });
    }

    function onClickCapture(event: MouseEvent<HTMLDivElement>) {
        if (!suppressClick.current || !event.detail) return;

        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
    }

    return {
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel: clear,
        onLostPointerCapture: clear,
        onClickCapture,
    };
}
