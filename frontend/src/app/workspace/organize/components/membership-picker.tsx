import { useState } from 'react';
import { PickerChoice } from '@/components/templates/picker-dialog/choice';
import type { Group } from '@/app/workspace/types';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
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
                    <ShortcutButton shortcut="save" className="primary" type="button" onClick={finish}>
                        {t('organize.done')}
                    </ShortcutButton>
                </>
            }
        >
            {!visible.length && <p>{t(groups.length ? 'organize.noMatches' : 'organize.noGroups')}</p>}
            {visible.map(({ id, name, icon, color }) => (
                <PickerChoice
                    key={id}
                    value={id}
                    label={name}
                    selected={selection}
                    onChange={setSelection}
                    icon={
                        <span className={`group-icon ${color ?? ''}`}>
                            <MachineIcon name={icon || 'folder'} />
                        </span>
                    }
                />
            ))}
        </PickerDialog>
    );
}
