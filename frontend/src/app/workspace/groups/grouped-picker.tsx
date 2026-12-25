import { FolderOpen } from 'lucide-react';
import type { Group } from '@/app/workspace/types';
import type { PickerItem } from '@/components/templates/picker-dialog/choice';
import { PickerDialog, type PickerProps } from '@/components/templates/picker-dialog/picker-dialog';
import { useLocalize } from '@/core/providers';
import { GroupIcon } from './group-icon';
import './style.scss';

interface GroupedItem extends PickerItem {
    /** Leave out to list the item first, outside every group. */
    groups?: string[];
}

interface Props extends Omit<PickerProps<GroupedItem>, 'children'> {
    groups: Group[];
}

/** Picks hosts or keys listed under their groups. An item in several groups repeats in each one. */
export function GroupedPicker({ groups, ...picker }: Props) {
    const { t } = useLocalize();

    return (
        <PickerDialog {...picker}>
            {(visible, choice) => {
                const sections = groups
                    .map((group) => ({ group, members: visible.filter((item) => item.groups?.includes(group.id)) }))
                    .filter(({ members }) => members.length);

                if (!sections.length) return visible.map(choice);

                const first = visible.filter((item) => !item.groups);

                const ungrouped = visible.filter(
                    (item) => item.groups && !sections.some(({ members }) => members.includes(item)),
                );

                return (
                    <>
                        {first.map(choice)}
                        {sections.map(({ group: { id, name, color, icon }, members }) => (
                            <section key={id} role="group" aria-label={name} className={`choice-group ${color ?? ''}`}>
                                <h3>
                                    <GroupIcon icon={icon} color={color} />
                                    {name}
                                </h3>
                                {members.map(choice)}
                            </section>
                        ))}
                        {ungrouped.length > 0 && (
                            <section role="group" aria-label={t('hosts.ungrouped')} className="choice-group">
                                <h3>
                                    <GroupIcon fallback={FolderOpen} />
                                    {t('hosts.ungrouped')}
                                </h3>
                                {ungrouped.map(choice)}
                            </section>
                        )}
                    </>
                );
            }}
        </PickerDialog>
    );
}
