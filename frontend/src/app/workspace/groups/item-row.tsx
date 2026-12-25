import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Group } from '@/app/workspace/types';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';
import { GroupIcon } from './group-icon';

interface Props {
    icon?: string;
    color?: string;
    fallback: LucideIcon;
    name: string;
    hint: string;
    subtitle: string;
    /** Shown on hover when the subtitle needs explaining or can be cut short. */
    detail?: string;
    groups: Group[];
    children?: ReactNode;
}

/** A host or key in its list, with its groups and any markers after them. */
export function ItemRow({ icon, color, fallback, name, hint, subtitle, detail, groups, children }: Props) {
    const { t } = useLocalize();

    return (
        <>
            <GroupIcon icon={icon} color={color || 'default'} fallback={fallback} />
            <span>
                <Hint text={hint}>
                    <strong>{name}</strong>
                </Hint>
                {detail ? (
                    <Hint text={detail}>
                        <small>{subtitle}</small>
                    </Hint>
                ) : (
                    <small>{subtitle}</small>
                )}
            </span>
            {groups.map((group) => (
                <Hint key={group.id} text={t('organize.inGroup', { name: group.name })}>
                    <GroupIcon icon={group.icon} color={group.color} />
                </Hint>
            ))}
            {children}
        </>
    );
}
