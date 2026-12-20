import type { ReactTable, RowData, TableFeatures } from '@tanstack/react-table';

interface TableProps<Features extends TableFeatures, Data extends RowData> {
    table: ReactTable<Features, Data>;
}

export function Table<Features extends TableFeatures, Data extends RowData>({ table }: TableProps<Features, Data>) {
    const { rows } = table.getRowModel();

    return (
        <table>
            <thead>
                {table.getHeaderGroups().map((group) => (
                    <tr key={group.id}>
                        {group.headers.map((header) => (
                            <th key={header.id} scope="col" colSpan={header.colSpan}>
                                {!header.isPlaceholder && <table.FlexRender header={header} />}
                            </th>
                        ))}
                    </tr>
                ))}
            </thead>
            <tbody>
                {rows.map((row) => (
                    <tr key={row.id}>
                        {row.getAllCells().map((cell) => (
                            <td key={cell.id}>
                                <table.FlexRender cell={cell} />
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
