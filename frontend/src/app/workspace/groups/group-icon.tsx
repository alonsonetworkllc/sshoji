import { Folder, type LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import './style.scss';

interface Props extends Omit<ComponentProps<'span'>, 'className' | 'children'> {
    icon?: string;
    color?: string;
    fallback?: LucideIcon;
}

export function GroupIcon({ icon, color = '', fallback = Folder, ...props }: Props) {
    return (
        <span {...props} className={`group-icon ${color}`}>
            <MachineIcon name={icon} fallback={fallback} />
        </span>
    );
}
