import { useRef } from 'react';
import {
    columnFilteringFeature,
    createFilteredRowModel,
    globalFilteringFeature,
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
}

export function DataTable<Data extends RowData>({
    data,
    columns,
    search,
    placeholder,
    clear,
    empty,
    of,
}: DataTableProps<Data>) {
    const input = useRef<HTMLInputElement>(null);
    const table = useTable({ features: dataTableFeatures, data, columns });
    const query: string = table.state.globalFilter ?? '';
    const count = table.getRowModel().rows.length;

    function clearSearch() {
        table.setGlobalFilter('');
        input.current?.focus();
    }

    return (
        <div className="data-table">
            <div className="search">
                <Search aria-hidden="true" />
                <input
                    ref={input}
                    type="search"
                    aria-label={search}
                    placeholder={placeholder}
                    value={query}
                    onChange={(event) => table.setGlobalFilter(event.currentTarget.value)}
                />
                {query && (
                    <m.button type="button" aria-label={clear} onClick={clearSearch} {...press}>
                        <X aria-hidden="true" />
                    </m.button>
                )}
                <output>
                    {count} {of} {data.length}
                </output>
            </div>
            {count ? <Table table={table} /> : <p role="status">{empty}</p>}
        </div>
    );
}
