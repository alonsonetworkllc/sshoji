import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Group } from '@/app/workspace/types';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import { Hint } from '@/components/ui/tooltip/hint';
import { GroupIcon } from './group-icon';

interface Props {
    icon?: string;
    color?: string;
    fallback: LucideIcon;
    name: string;
    hint?: string;
    subtitle: string;
    groups: Group[];
    children?: ReactNode;
}

/** A host or key in its list, with its groups and any markers after them. */
export function ItemRow({ icon, color, fallback, name, hint = name, subtitle, groups, children }: Props) {
    return (
        <>
            <span className={`group-icon ${color || 'default'}`}>
                <MachineIcon name={icon} fallback={fallback} />
            </span>
            <span>
                <Hint text={hint}>
                    <strong>{name}</strong>
                </Hint>
                <Hint text={subtitle}>
                    <small>{subtitle}</small>
                </Hint>
            </span>
            {groups.map((group) => (
                <Hint key={group.id} text={group.name}>
                    <GroupIcon icon={group.icon} color={group.color} />
                </Hint>
            ))}
            {children}
        </>
    );
}
