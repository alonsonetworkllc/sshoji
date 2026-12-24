import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@tanstack/react-form';
import { blockText, readBlock, removeOption } from '@/app/hosts/directives/block';
import { configured } from '@/app/hosts/directives/options';
import type { BlockView, HostBlock, HostDraft } from '@/app/hosts/types';
import { useAppForm } from '@/core/form';

function settings(source: string | BlockView | null, summary?: HostBlock) {
    const text = typeof source === 'string' ? source : source?.text;
    const lines = text ? readBlock(text) : [];

    const entries =
        lines.length || !summary
            ? lines
            : [...summary.settings, ...(summary.directives ?? [])].sort((a, b) => a.line - b.line);

    const values: Record<string, string> = {};

    const rows = configured(entries).rows.map((row) => {
        const entry = entries[row.index];
        const index = 'line' in entry && summary ? entry.line - summary.line : row.index;

        values[`line${index}`] = entry.value ?? '';

        return { ...row, index, value: entry.value };
    });

    return { lines, rows, values };
}

type Settings = ReturnType<typeof settings>;

// The file can move between the summary and the full read, so a line number does not identify a setting.
function matchRows(before: Settings['rows'], next: Settings['rows']) {
    type Row = Settings['rows'][number];

    const matches = new Map<Row, Row>();
    const free = new Set(next);
    const count = (rows: Row[], key: string) => rows.filter((row) => row.key === key).length;

    // Exact matches claim their row first, so a fallback cannot overwrite another setting.
    const passes: ((row: Row, item: Row) => boolean)[] = [
        (row, item) => row.value === item.value && row.occurrence === item.occurrence,
        (row, item) => row.value === item.value,
        (row, item) => row.occurrence === item.occurrence && count(before, row.key) === count(next, row.key),
    ];

    for (const accepts of passes) {
        for (const row of before) {
            if (matches.has(row)) continue;

            const match = [...free].find((item) => item.key === row.key && accepts(row, item));

            if (!match) continue;

            matches.set(row, match);
            free.delete(match);
        }
    }

    return matches;
}

// Keep original spelling (including quotes) unless a form value supersedes it.
function structure({ lines, rows }: ReturnType<typeof settings>, initial: HostDraft, applied: HostDraft) {
    const additional = new Set(rows.map((row) => row.index));
    let identity = 0;
    const layout = [];

    for (const [index, line] of lines.entries()) {
        if (additional.has(index)) {
            layout.push({ ...line, value: '_' });
            continue;
        }

        const name = line.name.toLowerCase();

        if (name === 'identityfile') identity++;

        const before = commonValue(initial, name, identity);
        const after = commonValue(applied, name, identity);

        if (before === after) layout.push(line);
        else if ((before && after) || line.suffix.trim()) layout.push({ ...line, value: '_' });
    }

    return blockText(layout);
}

function commonValue(draft: HostDraft, name: string, identity: number) {
    switch (name) {
        case 'host':
            return draft.alias;
        case 'hostname':
            return draft.destination;
        case 'user':
            return draft.user;
        case 'port':
            return draft.port;
        case 'identityfile':
            return draft.identities[identity - 1];
    }
}

export function useAdditional(
    source: string | BlockView | null,
    initial: HostDraft,
    summary?: HostBlock,
    original?: string | null,
) {
    const current = useMemo(() => settings(source, summary), [source, summary]);
    const { rows, lines, values } = current;
    const form = useAppForm({ defaultValues: values });
    const previous = useRef(current);
    const [removed, setRemoved] = useState<number[]>([]);
    const [lost, setLost] = useState<string[]>([]);

    useLayoutEffect(() => {
        const before = previous.current;

        if (before === current) return;

        previous.current = current;
        setRemoved((indices) => (indices.length ? [] : indices));

        const next = { ...values };
        const unmatched: string[] = [];

        // The first keystroke can arrive before the full block (comments and all) does.
        if (!before.lines.length && typeof source === 'string') {
            const matches = matchRows(before.rows, rows);

            for (const row of before.rows) {
                const name = `line${row.index}`;
                const value = form.state.values[name];

                if (value === before.values[name]) continue;

                const match = matches.get(row);

                if (match) next[`line${match.index}`] = value;
                else unmatched.push(row.label);
            }
        }

        setLost(unmatched);
        // Carried edits are not defaults. Replacing the defaults lets the next render reset them.
        form.reset(next, { keepDefaultValues: true });
    }, [current, form, rows, source, values]);

    const edited = useStore(form.store, (state) =>
        rows.some(({ index }) => state.values[`line${index}`] !== values[`line${index}`]),
    );

    const dirty = edited || removed.length > 0;

    function serialize(edits: Record<string, string>) {
        let result = lines.map((line, index) => {
            const value = edits[`line${index}`];

            return value === undefined ? line : { ...line, value };
        });

        for (const index of [...removed].sort((a, b) => b - a)) result = removeOption(result, index);

        return blockText(result);
    }

    const baseline = useMemo(() => {
        if (!summary || !original || !source || typeof source === 'string') return;

        const before = settings(original);

        return {
            structureChanged: structure(before, initial, source.draft) !== structure(current, initial, source.draft),
            rows: before.rows,
            originalValues: new Set(before.rows.map(({ key, value }) => `${key}:${value}`)),
        };
    }, [original, summary, source, current, initial]);

    const changed = useStore(form.store, (state) => {
        // Applied text with no original to compare must still count as a change.
        if (!baseline) return dirty || (!!summary && !!source && typeof source !== 'string');

        return (
            removed.length > 0 ||
            baseline.structureChanged ||
            rows.some(({ index }, position) => state.values[`line${index}`] !== baseline.rows[position]?.value)
        );
    });

    function changedText() {
        if (dirty && lines.length) return serialize(form.state.values);
    }

    function enteredInSheet(key: string, value: string) {
        if (!summary && source && typeof source !== 'string') return true;

        return !!baseline && !baseline.originalValues.has(`${key}:${value}`);
    }

    function remove(index: number) {
        if (!lines.length) return;

        setRemoved((current) => [...current, index]);
    }

    return {
        form,
        rows: rows.filter(({ index }) => !removed.includes(index)),
        remove,
        changedText,
        dirty,
        changed,
        enteredInSheet,
        lost,
        loaded: lines.length > 0,
    };
}
