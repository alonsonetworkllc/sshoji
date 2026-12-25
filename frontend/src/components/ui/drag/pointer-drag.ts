import { useEffect, useRef, type PointerEvent, type MouseEvent } from 'react';
import './style.scss';

interface Target<T> {
    drop: (item: T) => void;
    accepts: (item: T) => boolean;
}

const maxCards = 4;

function createPreview(button: Element | null, ids: string[]) {
    const count = ids.length;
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

    label.textContent = button?.getAttribute('aria-label') || button?.textContent || ids[0];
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

/** Drags whose items only land on targets made here. WKWebView sends native drags to the key importer. */
export function createPointerDrag<T extends { ids: string[] }>() {
    const targets = new WeakMap<Element, Target<T>>();

    function registerDropTarget(
        element: Element | null,
        drop: Target<T>['drop'],
        accepts: Target<T>['accepts'] = () => true,
    ) {
        if (element) targets.set(element, { drop, accepts });
    }

    function targetAt(x: number, y: number, item: T) {
        let element = document.elementFromPoint(x, y);

        while (element && !targets.get(element)?.accepts(item)) element = element.parentElement;

        return element;
    }

    /** Spread the result on an element around the buttons to drag. `grab` says what a button carries. */
    function usePointerDrag(disabled: boolean, grab: (button: HTMLButtonElement, shift: boolean) => T | undefined) {
        const pointer = useRef<{
            id: number;
            x: number;
            y: number;
            dragging: boolean;
            target: Element | null;
            preview: HTMLElement | null;
            item: T;
        } | null>(null);

        const suppressClick = useRef(false);

        function clear() {
            pointer.current?.target?.removeAttribute('data-drop');
            pointer.current?.preview?.remove();
            pointer.current = null;
        }

        useEffect(() => clear, []);

        function onPointerDown(event: PointerEvent<HTMLDivElement>) {
            if (disabled || event.button !== 0 || !(event.target instanceof Element)) return;

            // Capturing the pointer would move the click from this part to the whole button.
            if (event.target.closest('[data-no-drag]')) return;

            const button = event.target.closest('button');
            const item = button && grab(button, event.shiftKey);

            if (!item) return;

            suppressClick.current = false;
            button.setPointerCapture?.(event.pointerId);
            pointer.current = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                dragging: false,
                target: null,
                preview: null,
                item,
            };
        }

        function onPointerMove(event: PointerEvent<HTMLDivElement>) {
            const start = pointer.current;

            if (!start || start.id !== event.pointerId) return;

            if (!start.dragging && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8) return;

            if (!start.dragging) {
                start.dragging = true;

                const button = event.target instanceof Element ? event.target.closest('button') : null;

                start.preview = createPreview(button, start.item.ids);
                document.body.append(start.preview);
            }

            if (start.preview) start.preview.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;

            const target = targetAt(event.clientX, event.clientY, start.item);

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

            const target = targetAt(event.clientX, event.clientY, start.item);

            if (target) targets.get(target)?.drop(start.item);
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

    return { registerDropTarget, usePointerDrag };
}
