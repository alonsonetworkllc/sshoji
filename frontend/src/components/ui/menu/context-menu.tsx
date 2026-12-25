import type { ReactElement, ReactNode } from 'react';
import { Menu, MenuContent, MenuContextTrigger } from '@ui-sdk/react/menu';

interface Props {
    items: ReactNode;
    disabled?: boolean;
    /** The element that opens the menu on a right-click. */
    children: ReactElement;
}

export function ContextMenu({ items, disabled, children }: Props) {
    return (
        <Menu>
            <MenuContextTrigger disabled={disabled} render={children} />
            <MenuContent>{items}</MenuContent>
        </Menu>
    );
}
