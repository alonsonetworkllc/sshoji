import type { ReactTable, RowData, TableFeatures } from '@tanstack/react-table';
import type { KeyboardEvent } from 'react';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';

interface TableProps<Features extends TableFeatures, Data extends RowData> {
    table: ReactTable<Features, Data>;
    label: string;
    name: (item: Data) => string;
    describe?: (item: Data) => string;
    selected: string;
    select: (id: string) => void;
}

export function Table<Features extends TableFeatures, Data extends RowData>({
    table,
    label,
    name,
    describe,
    selected,
    select,
}: TableProps<Features, Data>) {
    const { rows } = table.getRowModel();

    function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        let next: number;

        switch (event.key) {
            case 'ArrowDown':
                next = index + 1;
                break;
            case 'ArrowUp':
                next = index - 1;
                break;
            case 'Home':
                next = 0;
                break;
            case 'End':
                next = rows.length - 1;
                break;
            default:
                return;
        }

        event.preventDefault();

        const row = rows[next];

        if (!row) return;

        select(row.id);
        event.currentTarget.closest('tbody')?.rows[next]?.querySelector('button')?.focus();
    }

    return (
        <table aria-label={label}>
            <tbody>
                {rows.map((row, index) => (
                    <tr key={row.id}>
                        <td>
                            <m.button
                                type="button"
                                aria-label={name(row.original)}
                                aria-description={describe?.(row.original)}
                                aria-pressed={row.id === selected}
                                tabIndex={row.id === selected ? 0 : -1}
                                onKeyDown={(event) => navigate(event, index)}
                                onClick={() => select(row.id)}
                                {...press}
                            >
                                {row.getAllCells().map((cell) => (
                                    <table.FlexRender key={cell.id} cell={cell} />
                                ))}
                            </m.button>
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
