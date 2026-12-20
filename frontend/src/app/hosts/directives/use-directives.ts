import { useSelector } from '@tanstack/react-form';
import { useIsPresent } from 'motion/react';
import { useId, useLayoutEffect, useMemo, useRef } from 'react';
import { blockText, editText, insertOption, readBlock, removeOption } from '@/app/hosts/directives/block';
import { catalog } from '@/app/hosts/directives/catalog';
import { useAppForm } from '@/core/form';

export interface DirectiveProps {
    text: string;
    onApply: (text: string) => void;
    onCancel: () => void;
    onReload?: () => void;
    busy: boolean;
    error: string | null;
}

function options(lines: { name: string }[], query: string) {
    const filter = query.trim().toLowerCase();
    const counts = new Map<string, number>();
    const rows = [];
    for (const [index, { name }] of lines.entries()) {
        const key = name.toLowerCase();
        if (!name || !key.includes(filter)) continue;
        const occurrence = (counts.get(key) ?? 0) + 1;
        counts.set(key, occurrence);
        const locked = key === 'include' || key === 'match';
        rows.push({ index, key, label: name, occurrence, locked, canRepeat: !locked && key !== 'host' });
    }
    for (const row of rows) {
        if (counts.get(row.key) !== 1) row.label += ` ${row.occurrence}`;
    }
    const available = catalog.filter((name) => name.toLowerCase().includes(filter) && !counts.has(name.toLowerCase()));
    return { rows, available };
}

export function useDirectives({ text, onApply, onCancel, busy }: DirectiveProps) {
    const group = useId();
    const present = useIsPresent();
    const defaults = useMemo(() => ({ lines: readBlock(text), search: '' }), [text]);
    const newline = defaults.lines[0].ending || '\n';
    const form = useAppForm({
        defaultValues: defaults,
        onSubmit: ({ value }) => onApply(blockText(value.lines)),
    });
    const search = useSelector(form.store, (state) => state.values.search);
    const structure = useSelector(form.store, (state) => state.values.lines, {
        compare: (a, b) => a.length === b.length && a.every((line, i) => line.name === b[i].name),
    });
    const { rows, available } = options(structure, search);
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

    return {
        form,
        group,
        fields,
        present,
        rows,
        available,
        add,
        remove,
        repeat: (index: number) => add(form.state.values.lines[index].name, index),
        edit: (value: string) => form.setFieldValue('lines', (lines) => editText(lines, value, newline)),
        changeView: () => form.setFieldValue('search', ''),
        dismiss: (open: boolean) => {
            if (!open && present && !busy) onCancel();
        },
        apply: () => {
            if (!busy) void form.handleSubmit();
        },
    };
}
