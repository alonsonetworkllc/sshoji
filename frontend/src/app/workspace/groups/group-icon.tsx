import { Folder } from 'lucide-react';
import type { ComponentProps } from 'react';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import './style.scss';

interface Props extends Omit<ComponentProps<'span'>, 'className' | 'children'> {
    icon?: string;
    color?: string;
}

export function GroupIcon({ icon, color = '', ...props }: Props) {
    return (
        <span {...props} className={`group-icon ${color}`}>
            <MachineIcon name={icon} fallback={Folder} />
        </span>
    );
}
