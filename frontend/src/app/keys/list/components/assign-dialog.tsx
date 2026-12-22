import { useState } from 'react';
import type { HostReport } from '@/app/hosts/types';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
import { useLocalize } from '@/core/providers';

interface Props {
    path: string;
    report: HostReport;
    rows: number[];
    close: () => void;
    assign: (rows: number[]) => void;
}

export function AssignDialog({ path, report, rows, close, assign }: Props) {
    const { t } = useLocalize();
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState<number[]>([]);
    const search = query.trim().toLocaleLowerCase();

    const visible = rows.filter((row) => {
        const block = report.blocks[row];

        return block && `${block.aliases.join(' ')} ${block.file}`.toLocaleLowerCase().includes(search);
    });

    return (
        <PickerDialog
            title={t('keyList.assignTitle')}
            subtitle={path}
            searchLabel={t('keyList.searchHosts')}
            query={query}
            onQueryChange={setQuery}
            close={close}
            actions={
                <>
                    <small role="status">
                        {t('keyList.selected')}: {selected.length}
                    </small>
                    <button type="button" onClick={close}>
                        {t('keyList.cancel')}
                    </button>
                    <button
                        type="button"
                        className="primary"
                        disabled={!selected.length}
                        onClick={() => assign(selected)}
                    >
                        {t('keyList.review')}
                    </button>
                </>
            }
        >
            {visible.map((row) => {
                const block = report.blocks[row];

                if (!block) return null;

                return (
                    <label className="choice" key={row}>
                        <input
                            type="checkbox"
                            checked={selected.includes(row)}
                            onChange={(event) =>
                                setSelected(
                                    event.currentTarget.checked
                                        ? [...selected, row]
                                        : selected.filter((value) => value !== row),
                                )
                            }
                        />
                        <span>
                            {block.aliases.join(' ')}{' '}
                            <small>
                                {block.file}:{block.line}
                            </small>
                        </span>
                    </label>
                );
            })}
            {!visible.length && <p>{t('keyList.noHosts')}</p>}
        </PickerDialog>
    );
}
