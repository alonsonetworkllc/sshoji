import { useRef, type ReactNode } from 'react';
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
    editingId?: string;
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
    editingId,
}: DataTableProps<Data>) {
    const input = useRef<HTMLInputElement>(null);

    const table = useTable({
        features: dataTableFeatures,
        data,
        columns,
        getRowId: identify,
        enableMultiRowSelection: false,
    });

    const query: string = table.state.globalFilter ?? '';
    const rows = table.getRowModel().rows;

    const active =
        rows.find((row) => (editingId === undefined ? row.getIsSelected() : row.id === editingId)) ?? rows[0];

    function clearSearch() {
        table.setGlobalFilter('');
        input.current?.focus();
    }

    return (
        <div className="data-table">
            <div className="browser" inert={editingId !== undefined}>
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
                                    ?.querySelector<HTMLButtonElement>('td button[aria-pressed=true]')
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
                            selected={active.id}
                            select={(id) => table.setRowSelection({ [id]: true })}
                        />
                    )}
                </div>
                <output>
                    {rows.length} {of} {data.length}
                </output>
            </div>
            {active ? (
                <section className="inspector" tabIndex={0} key={active.id} aria-label={name(active.original)}>
                    {detail(active.original)}
                </section>
            ) : (
                <p role="status">{empty}</p>
            )}
        </div>
    );
}
