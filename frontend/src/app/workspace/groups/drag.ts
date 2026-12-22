import { useContext, useEffect, useRef, type PointerEvent, type MouseEvent } from 'react';
import { RowSelection } from '@/components/templates/data-table/selection';
import './drag.scss';

type Item = { kind: 'host' | 'key'; ids: string[] };

const targets = new WeakMap<Element, (item: Item) => void>();

export function registerDropTarget(element: Element | null, accept: (item: Item) => void) {
    if (element) targets.set(element, accept);
}

function targetAt(x: number, y: number) {
    let element = document.elementFromPoint(x, y);

    while (element && !targets.has(element)) element = element.parentElement;

    return element;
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
            const preview = document.createElement('div');
            const icon = button?.querySelector('svg');
            const label = document.createElement('span');
            const count = document.createElement('span');

            preview.className = 'drag-preview';
            preview.setAttribute('aria-hidden', 'true');

            if (icon) preview.append(icon.cloneNode(true));

            label.textContent = button?.getAttribute('aria-label') || button?.textContent || id;
            preview.append(label);
            count.className = 'count';
            count.textContent = String(start.ids.length);
            preview.append(count);
            document.body.append(preview);
            start.preview = preview;
        }

        if (start.preview)
            start.preview.style.transform = `translate(${event.clientX + 12}px, ${event.clientY + 12}px)`;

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
