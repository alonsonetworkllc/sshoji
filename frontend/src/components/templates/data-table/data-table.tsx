import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
    columnFilteringFeature,
    createFilteredRowModel,
    globalFilteringFeature,
    rowSelectionFeature,
    tableFeatures,
    useTable,
    type ColumnDef,
    type RowData,
} from '@tanstack/react-table';
import { Search, X } from 'lucide-react';
import * as m from 'motion/react-m';
import { Table } from '@/components/ui/table/table';
import { press } from '@/core/motion';
import { RowSelection } from './selection';
import './style.scss';

export const dataTableFeatures = tableFeatures({
    columnFilteringFeature,
    globalFilteringFeature,
    rowSelectionFeature,
    filteredRowModel: createFilteredRowModel(),
});

interface DataTableProps<Data extends RowData> {
    data: readonly Data[];
    columns: readonly ColumnDef<typeof dataTableFeatures, Data>[];
    search: string;
    placeholder: string;
    clear: string;
    empty: string;
    of: string;
    name: (item: Data) => string;
    describe?: (item: Data) => string;
    identify: (item: Data, index: number) => string;
    detail: (item: Data) => ReactNode;
    detailOverride?: ReactNode;
    detailOverrideLabel?: string;
    editingId?: string;
    locked?: boolean;
    selectedId?: string;
    wrapRow?: (item: Data, button: ReactNode) => ReactNode;
}

export function DataTable<Data extends RowData>({
    data,
    columns,
    search,
    placeholder,
    clear,
    empty,
    of,
    name,
    describe,
    identify,
    detail,
    detailOverride,
    detailOverrideLabel,
    editingId,
    locked,
    selectedId,
    wrapRow,
}: DataTableProps<Data>) {
    const input = useRef<HTMLInputElement>(null);
    const entries = useRef(new Map<string, { kind: 'host' | 'key'; id: string }>());
    const anchor = useRef<string | undefined>(undefined);
    const [activeId, setActiveId] = useState<string>();

    const table = useTable({
        features: dataTableFeatures,
        data,
        columns,
        getRowId: identify,
        enableMultiRowSelection: true,
    });

    const lastRequested = useRef<string | undefined>(undefined);

    useLayoutEffect(() => {
        if (lastRequested.current === selectedId) return;

        lastRequested.current = selectedId;

        if (selectedId === undefined) return;

        table.setGlobalFilter('');
        table.setRowSelection({ [selectedId]: true });
        setActiveId(selectedId);
        anchor.current = selectedId;
    }, [selectedId, table]);

    const query: string = table.state.globalFilter ?? '';
    const rows = table.getRowModel().rows;

    const active =
        rows.find((row) => row.id === (editingId ?? activeId)) ?? rows.find((row) => row.getIsSelected()) ?? rows[0];

    useLayoutEffect(() => {
        const visible = new Set(rows.map((row) => row.id));
        const selected = Object.keys(table.state.rowSelection).filter((id) => visible.has(id));

        if (selected.length && active) {
            if (anchor.current && !visible.has(anchor.current)) anchor.current = active.id;

            if (activeId && !visible.has(activeId)) setActiveId(active.id);
        }

        if (selected.length !== Object.keys(table.state.rowSelection).length) {
            table.setRowSelection(Object.fromEntries(selected.map((id) => [id, true])));
        }
    }, [rows, table, active, activeId]);

    function rangeTo(id: string) {
        const visible = rows.map((row) => row.id);
        const origin = anchor.current && visible.includes(anchor.current) ? anchor.current : active?.id;
        const start = visible.indexOf(origin ?? id);
        const end = visible.indexOf(id);

        return visible.slice(Math.min(start, end), Math.max(start, end) + 1);
    }

    function select(id: string, shift = false, toggle = false) {
        if (shift) {
            anchor.current ??= active?.id;
            table.setRowSelection(Object.fromEntries(rangeTo(id).map((key) => [key, true])));
        } else if (toggle) {
            const selected = { ...table.state.rowSelection };

            if (!Object.keys(selected).length && active) selected[active.id] = true;

            if (selected[id] && Object.keys(selected).length > 1) {
                delete selected[id];

                const next = id === active?.id ? Object.keys(selected)[0] : active?.id;

                table.setRowSelection(selected);
                anchor.current = next;
                setActiveId(next);

                return;
            }

            selected[id] = true;
            table.setRowSelection(selected);
            anchor.current = id;
        } else {
            table.setRowSelection({ [id]: true });
            anchor.current = id;
        }

        setActiveId(id);
    }

    function clearSearch() {
        table.setGlobalFilter('');
        input.current?.focus();
    }

    let inspector: ReactNode = <p role="status">{empty}</p>;

    if (active && !detailOverride) {
        inspector = (
            <section className="inspector" tabIndex={0} key={active.id} aria-label={name(active.original)}>
                {detail(active.original)}
            </section>
        );
    }

    if (detailOverride) {
        inspector = (
            <section className="inspector" tabIndex={0} aria-label={detailOverrideLabel}>
                {detailOverride}
            </section>
        );
    }

    return (
        <div className="data-table">
            <div className="browser" inert={locked || editingId !== undefined}>
                <div className="search">
                    <Search aria-hidden="true" />
                    <input
                        ref={input}
                        type="search"
                        aria-label={search}
                        placeholder={placeholder}
                        value={query}
                        onChange={(event) => table.setGlobalFilter(event.currentTarget.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') clearSearch();

                            if (event.key === 'ArrowDown')
                                event.currentTarget
                                    .closest('.browser')
                                    ?.querySelector<HTMLButtonElement>('td button[tabindex="0"]')
                                    ?.focus();
                        }}
                    />
                    {query && (
                        <m.button type="button" aria-label={clear} onClick={clearSearch} {...press}>
                            <X aria-hidden="true" />
                        </m.button>
                    )}
                </div>
                <div className="results">
                    {active && (
                        <Table
                            table={table}
                            label={search}
                            name={name}
                            describe={describe}
                            wrapRow={(item, button, rowId) => {
                                const context = {
                                    register: (kind: 'host' | 'key', id: string) => {
                                        entries.current.set(rowId, { kind, id });

                                        return () => {
                                            entries.current.delete(rowId);
                                        };
                                    },
                                    items: (kind: 'host' | 'key', id: string, shift: boolean) => {
                                        if (!shift && !table.state.rowSelection[rowId]) return [id];

                                        const selected = shift
                                            ? rangeTo(rowId)
                                            : rows.filter((row) => row.getIsSelected()).map((row) => row.id);

                                        return selected.flatMap((key) => {
                                            const entry = entries.current.get(key);

                                            return entry?.kind === kind && entry.id ? [entry.id] : [];
                                        });
                                    },
                                };

                                return (
                                    <RowSelection.Provider value={context}>
                                        {wrapRow ? wrapRow(item, button) : button}
                                    </RowSelection.Provider>
                                );
                            }}
                            selected={active.id}
                            selection={table.state.rowSelection}
                            select={select}
                        />
                    )}
                </div>
                <output>
                    {rows.length} {of} {data.length}
                </output>
            </div>
            {inspector}
        </div>
    );
}
