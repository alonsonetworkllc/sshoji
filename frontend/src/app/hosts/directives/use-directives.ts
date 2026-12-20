import { useSelector } from '@tanstack/react-form';
import { useIsPresent } from 'motion/react';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { blockText, editText, insertOption, readBlock, removeOption } from '@/app/hosts/directives/block';
import { directiveOptions } from '@/app/hosts/directives/options';
import { useAppForm } from '@/core/form';

export interface DirectiveProps {
    text: string;
    onApply: (text: string) => void;
    onCancel: () => void;
    onReload?: () => void;
    busy: boolean;
    error: string | null;
}

function sameDirectives(left: { name: string }[], right: { name: string }[]) {
    return left.length === right.length && left.every((line, index) => line.name === right[index].name);
}

export function useDirectives({ text, onApply, onCancel, busy }: DirectiveProps) {
    const present = useIsPresent();

    const defaults = useMemo(() => ({ lines: readBlock(text), search: '' }), [text]);
    const newline = defaults.lines[0].ending || '\n';

    const form = useAppForm({
        defaultValues: defaults,
        onSubmit: ({ value }) => onApply(blockText(value.lines)),
    });

    const search = useSelector(form.store, (state) => state.values.search);

    const structure = useSelector(form.store, (state) => state.values.lines, {
        compare: sameDirectives,
    });

    const { rows, available } = useMemo(() => directiveOptions(structure, search), [structure, search]);
    const fields = useRef<HTMLDivElement>(null);
    const focus = useRef<number | null>(null);

    useLayoutEffect(() => {
        if (focus.current === null) return;

        const field = fields.current?.querySelector<HTMLInputElement>(`[data-line="${focus.current}"] input`);

        (field ?? fields.current?.querySelector('input'))?.focus();
        focus.current = null;
    }, [structure]);

    function add(name: string, after?: number) {
        const next = insertOption(form.state.values.lines, name, newline, after);

        focus.current = next.index;
        form.setFieldValue('lines', next.lines);
    }

    function remove(index: number) {
        const next = removeOption(form.state.values.lines, index);

        focus.current = rows.findLast((row) => row.index < index)?.index ?? -1;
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
        add,
        remove,
        repeat: (index: number) => add(form.state.values.lines[index].name, index),
        edit: (value: string) => form.setFieldValue('lines', (lines) => editText(lines, value, newline)),
        changeView: () => form.setFieldValue('search', ''),
        dismiss,
        apply,
    };
}
