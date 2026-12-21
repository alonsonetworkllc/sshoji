import { useSelector } from '@tanstack/react-form';
import { useIsPresent } from 'motion/react';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
    appendOptions,
    blockText,
    editText,
    insertOption,
    readBlock,
    removeOption,
} from '@/app/hosts/directives/block';
import { directiveOptions } from '@/app/hosts/directives/options';
import { initialValue } from '@/app/hosts/directives/controls';
import { useAppForm } from '@/core/form';

export interface DirectiveProps {
    text: string;
    onApply: (text: string) => void;
    onCancel: () => void;
    onReload?: () => void;
    finalFocus?: () => HTMLButtonElement | null;
    busy: boolean;
    error: string | null;
}

function sameDirectives(left: { name: string }[], right: { name: string }[]) {
    return left.length === right.length && left.every((line, index) => line.name === right[index].name);
}

export function useDirectives({ text, onApply, onCancel, busy }: DirectiveProps) {
    const present = useIsPresent();

    const defaults = useMemo(() => {
        const pending: Record<string, string> = {};

        return { lines: readBlock(text), pending, search: '' };
    }, [text]);

    const newline = defaults.lines[0].ending || '\n';

    const form = useAppForm({
        defaultValues: defaults,
        onSubmit: ({ value }) => onApply(blockText(appendOptions(value.lines, value.pending, newline))),
    });

    const search = useSelector(form.store, (state) => state.values.search);

    const structure = useSelector(form.store, (state) => state.values.lines, {
        compare: sameDirectives,
    });

    const header = defaults.lines[0].value;
    const showHeader = !header || /\s/.test(header);

    const { rows, available } = useMemo(
        () => directiveOptions(structure, search, showHeader),
        [structure, search, showHeader],
    );

    const fields = useRef<HTMLDivElement>(null);
    const focus = useRef<number | null>(null);

    useLayoutEffect(() => {
        if (focus.current === null) return;

        const field = fields.current?.querySelector<HTMLElement>(
            `[data-line="${focus.current}"] :is([role=switch],input:not([type=hidden],[type=checkbox]))`,
        );

        (field ?? fields.current?.querySelector('input'))?.focus();
        focus.current = null;
    }, [structure]);

    function mergePending() {
        const { lines, pending } = form.state.values;
        const merged = appendOptions(lines, pending, newline);

        if (merged !== lines) {
            form.setFieldValue('lines', merged);
            form.setFieldValue('pending', {});
        }

        return merged;
    }

    function changeView() {
        mergePending();
        form.setFieldValue('search', '');
    }

    function repeat(target: number | string) {
        const lines = mergePending();
        const index = typeof target === 'number' ? target : lines.findIndex((line) => line.name === target);
        const name = lines[index].name;
        const next = insertOption(lines, name, newline, index);

        next.lines[next.index].value = initialValue(name);

        focus.current = next.index;
        form.setFieldValue('lines', next.lines);
    }

    function remove(target: number | string) {
        if (typeof target === 'string') {
            // Re-entered options must follow later edits: the first proxy setting wins.
            form.setFieldValue('pending', (current) => {
                const next = { ...current };

                delete next[target];

                return next;
            });

            return;
        }

        const next = removeOption(form.state.values.lines, target);

        focus.current = rows.findLast((row) => row.index < target)?.index ?? -1;
        form.setFieldValue('lines', next);
    }

    function dismiss(open: boolean) {
        if (!open && present && !busy) onCancel();
    }

    function apply() {
        if (!busy) void form.handleSubmit();
    }

    return {
        form,
        fields,
        present,
        rows,
        available,
        remove,
        repeat,
        edit: (value: string) => form.setFieldValue('lines', (lines) => editText(lines, value, newline)),
        changeView,
        dismiss,
        apply,
    };
}
