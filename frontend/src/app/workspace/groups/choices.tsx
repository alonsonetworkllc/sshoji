import { Folder, FolderOpen } from 'lucide-react';
import type { ReactNode } from 'react';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import type { Group } from '@/app/workspace/types';
import { useLocalize } from '@/core/providers';
import './style.scss';

interface Props<T> {
    items: T[];
    groups: Group[];
    belongs: (item: T, group: string) => boolean;
    children: (item: T) => ReactNode;
}

/** Lists picker choices by group. An item in several groups repeats in each one. */
export function GroupedChoices<T>({ items, groups, belongs, children }: Props<T>) {
    const { t } = useLocalize();

    const sections = groups
        .map(({ id, name, color = '', icon }) => ({
            id,
            name,
            color,
            icon: icon ? <MachineIcon name={icon} /> : <Folder aria-hidden="true" />,
            members: items.filter((item) => belongs(item, id)),
        }))
        .filter(({ members }) => members.length);

    const ungrouped = items.filter((item) => !sections.some(({ members }) => members.includes(item)));

    if (!sections.length) return items.map(children);

    if (ungrouped.length)
        sections.push({
            id: 'ungrouped',
            name: t('hosts.ungrouped'),
            color: '',
            icon: <FolderOpen aria-hidden="true" />,
            members: ungrouped,
        });

    return sections.map(({ id, name, color, icon, members }) => (
        <section key={id} role="group" aria-label={name} className={`choice-group ${color}`}>
            <h3>
                <span className={`group-icon ${color}`}>{icon}</span>
                {name}
            </h3>
            {members.map(children)}
        </section>
    ));
}
