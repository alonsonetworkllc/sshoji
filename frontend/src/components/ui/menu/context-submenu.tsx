import type { PropsWithChildren, ReactNode } from 'react';
import { MenuSub, MenuSubContent, MenuSubTrigger } from '@ui-sdk/react/menu';
import { ChevronRight } from 'lucide-react';

interface Props extends PropsWithChildren {
    icon?: ReactNode;
    label: string;
}

export function ContextSubmenu({ icon, label, children }: Props) {
    return (
        <MenuSub>
            <MenuSubTrigger>
                {icon || <span className="mark" />}
                <span>{label}</span>
                <ChevronRight className="trailing" aria-hidden="true" />
            </MenuSubTrigger>
            <MenuSubContent>{children}</MenuSubContent>
        </MenuSub>
    );
}
