import { useState, type ReactNode } from 'react';
import { attempt } from '@logosdx/utils';
import { organizable } from '@/app/workspace/rules';
import type { ItemKind, OrganizedItem, Workspace } from '@/app/workspace/types';
import { ContextMenu } from '@/components/ui/menu/context-menu';
import { useLocalize } from '@/core/providers';
import { useItemDrag } from './drag';
import { ItemActions, type ItemHandlers } from './item-actions';

interface Props extends ItemHandlers {
    kind: ItemKind;
    id: string;
    alias?: string;
    icon: string;
    groups: string[];
    /** Every selected item, when this row is one of several. The menu then acts on all of them. */
    selection?: () => OrganizedItem[];
    workspace: Workspace | null | undefined;
    fingerprint?: string | null;
    activeGroup?: string;
    disabled?: boolean;
    children: ReactNode;
}

export function ItemMenu({
    kind,
    id,
    alias,
    icon,
    groups,
    selection,
    workspace,
    fingerprint,
    activeGroup,
    disabled,
    children,
    ...handlers
}: Props) {
    const { t } = useLocalize();
    const { onDelete, onTrash } = handlers;

    const item: OrganizedItem = {
        id,
        copy: (kind === 'key' ? id : alias) || undefined,
        icon,
        groups,
        removable: !!(kind === 'key' ? onTrash : onDelete),
    };

    const canOrganize = organizable(kind, [item], workspace).owned.length > 0;
    const pointer = useItemDrag(kind, id, !!disabled || !canOrganize);
    const [copyFailed, setCopyFailed] = useState(false);

    async function copy(value: string) {
        const [, error] = await attempt(async () => navigator.clipboard.writeText(value));

        setCopyFailed(!!error);
    }

    return (
        <ContextMenu
            items={
                <ItemActions
                    kind={kind}
                    load={selection ?? (() => [item])}
                    workspace={workspace}
                    fingerprint={fingerprint}
                    activeGroup={activeGroup}
                    copy={(value) => void copy(value)}
                    {...handlers}
                />
            }
            disabled={disabled || (!canOrganize && !item.copy && !item.removable)}
        >
            <div className="group-item" {...pointer}>
                {children}
                {copyFailed && <small role="alert">{t('organize.copyFailed')}</small>}
            </div>
        </ContextMenu>
    );
}
