import { useState } from 'react';
import { GroupIcon } from '@/app/workspace/groups/group-icon';
import { toggled } from '@/app/workspace/rules';
import type { Group } from '@/app/workspace/types';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { useLocalize } from '@/core/providers';

interface Props {
    groups: Group[];
    value: string[];
    close: () => void;
    apply: (groups: string[]) => void;
}

export function MembershipPicker({ groups, value, close, apply }: Props) {
    const { t } = useLocalize();
    const [selection, setSelection] = useState(value);

    function finish() {
        apply(selection);
        close();
    }

    return (
        <PickerDialog
            title={t('organize.groups')}
            searchLabel={t('organize.searchGroups')}
            empty={t(groups.length ? 'organize.noMatches' : 'organize.noGroups')}
            items={groups.map(({ id, name, icon, color }) => ({
                id,
                label: name,
                icon: <GroupIcon icon={icon} color={color} />,
            }))}
            selected={selection}
            onSelect={(id) => setSelection(toggled(selection, id))}
            close={close}
            action={
                <ShortcutButton shortcut="save" className="primary" type="button" onClick={finish}>
                    {t('organize.done')}
                </ShortcutButton>
            }
        />
    );
}
