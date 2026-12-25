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
import { SearchField } from '@/components/ui/field/search';
import { Table } from '@/components/ui/table/table';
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
    /** Buttons beside the search field. */
    searchActions?: ReactNode;
    empty: string;
    of: string;
    selectedLabel: string;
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
    searchActions,
    empty,
    of,
    selectedLabel,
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
    const entries = useRef(new Map<string, { kind: 'host' | 'key'; id: string }>());
    const anchor = useRef<string | undefined>(undefined);
    const results = useRef<HTMLDivElement>(null);
    const reveal = useRef<string | undefined>(undefined);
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
        reveal.current = selectedId;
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

    // Wait for the cleared filter to render the requested row before scrolling to it.
    useLayoutEffect(() => {
        if (!reveal.current || active?.id !== reveal.current) return;

        reveal.current = undefined;

        const button = results.current?.querySelector<HTMLElement>('td button[tabindex="0"]');

        button?.scrollIntoView?.({ block: 'nearest' });
        button?.focus({ preventScroll: true });
    }, [active]);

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

    const selectedCount = Object.keys(table.state.rowSelection).length;

    let inspector: ReactNode = <p role="status">{empty}</p>;

    if (active && !detailOverride) {
        inspector = (
            <section
                className="inspector"
                tabIndex={0}
                key={active.id}
                aria-label={name(active.original)}
                // Rows can move while the default first row is in use, for example when a favorite changes.
                onFocusCapture={() => setActiveId(active.id)}
            >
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
                <div className="search-bar">
                    <SearchField
                        label={search}
                        placeholder={placeholder}
                        value={query}
                        onChange={(value) => table.setGlobalFilter(value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') table.setGlobalFilter('');

                            if (event.key === 'ArrowDown')
                                event.currentTarget
                                    .closest('.browser')
                                    ?.querySelector<HTMLButtonElement>('td button[tabindex="0"]')
                                    ?.focus();
                        }}
                    />
                    {searchActions}
                </div>
                <div className="results" ref={results}>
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
                    {selectedCount > 1 ? `${selectedCount} ${selectedLabel}` : `${rows.length} ${of} ${data.length}`}
                </output>
            </div>
            {inspector}
        </div>
    );
}
