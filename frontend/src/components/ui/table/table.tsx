import type { ReactTable, RowData, TableFeatures } from '@tanstack/react-table';
import type { KeyboardEvent, ReactNode } from 'react';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';

interface TableProps<Features extends TableFeatures, Data extends RowData> {
    table: ReactTable<Features, Data>;
    label: string;
    name: (item: Data) => string;
    describe?: (item: Data) => string;
    selected: string;
    selection: Readonly<Record<string, boolean>>;
    /** `browsing` is set while the keyboard moves through the rows. */
    select: (id: string, shift: boolean, toggle: boolean, browsing?: boolean) => void;
    /** Handles the Delete key on a row. */
    remove?: (item: Data) => void;
    wrapRow?: (item: Data, button: ReactNode, rowId: string) => ReactNode;
}

export function Table<Features extends TableFeatures, Data extends RowData>({
    table,
    label,
    name,
    describe,
    selected,
    selection,
    select,
    remove,
    wrapRow,
}: TableProps<Features, Data>) {
    const { rows } = table.getRowModel();

    function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        let next: number;

        switch (event.key) {
            // The delete key of a Mac keyboard reports Backspace.
            case 'Delete':
            case 'Backspace':
                event.preventDefault();

                if (!event.repeat) remove?.(rows[index].original);

                return;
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

        select(row.id, event.shiftKey, false, true);
        event.currentTarget.closest('tbody')?.rows[next]?.querySelector('button')?.focus();
    }

    return (
        <table aria-label={label}>
            <tbody>
                {rows.map((row, index) => {
                    const button = (
                        <m.button
                            type="button"
                            aria-label={name(row.original)}
                            aria-description={describe?.(row.original)}
                            aria-pressed={selection[row.id] || row.id === selected}
                            tabIndex={row.id === selected ? 0 : -1}
                            onKeyDown={(event) => navigate(event, index)}
                            onClick={(event) => select(row.id, event.shiftKey, event.metaKey || event.ctrlKey)}
                            {...press}
                        >
                            {row.getAllCells().map((cell) => (
                                <table.FlexRender key={cell.id} cell={cell} />
                            ))}
                        </m.button>
                    );

                    return (
                        <tr key={row.id}>
                            <td>{wrapRow ? wrapRow(row.original, button, row.id) : button}</td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}
