import { useState } from 'react';
import type { Group } from '@/app/workspace/types';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
import { useLocalize } from '@/core/providers';
import { MachineIcon } from './icon';

interface Props {
    groups: Group[];
    value: string[];
    close: () => void;
    apply: (groups: string[]) => void;
}

export function MembershipPicker({ groups, value, close, apply }: Props) {
    const { t } = useLocalize();
    const [query, setQuery] = useState('');
    const [selection, setSelection] = useState(value);
    const search = query.trim().toLocaleLowerCase();
    const visible = groups.filter((group) => group.name.toLocaleLowerCase().includes(search));

    function finish() {
        apply(selection);
        close();
    }

    return (
        <PickerDialog
            title={t('organize.groups')}
            searchLabel={t('organize.searchGroups')}
            query={query}
            onQueryChange={setQuery}
            close={close}
            actions={
                <>
                    <button type="button" onClick={close}>
                        {t('organize.cancel')}
                    </button>
                    <button className="primary" type="button" onClick={finish}>
                        {t('organize.done')}
                    </button>
                </>
            }
        >
            {!visible.length && <p>{t(groups.length ? 'organize.noMatches' : 'organize.noGroups')}</p>}
            {visible.map(({ id, name, icon, color }) => (
                <label className="choice" key={id}>
                    <input
                        type="checkbox"
                        checked={selection.includes(id)}
                        onChange={(event) =>
                            setSelection(
                                event.target.checked ? [...selection, id] : selection.filter((item) => item !== id),
                            )
                        }
                    />
                    <span className={`group-icon ${color ?? ''}`}>
                        <MachineIcon name={icon || 'folder'} />
                    </span>
                    {name}
                </label>
            ))}
        </PickerDialog>
    );
}
