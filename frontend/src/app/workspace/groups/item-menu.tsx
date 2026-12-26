import { useState, type ReactNode } from 'react';
import { attempt } from '@logosdx/utils';
import { MenuSeparator } from '@ui-sdk/react/menu';
import {
    Check,
    CircleOff,
    Copy,
    Fingerprint,
    Folder,
    FolderMinus,
    KeyRound,
    MonitorUp,
    Palette,
    SquareTerminal,
    Star,
    StarOff,
    Trash2,
} from 'lucide-react';
import { iconCategories, iconGroups, MachineIcon } from '@/app/workspace/organize/components/icon';
import { groupsFor, toggled } from '@/app/workspace/rules';
import type { Machine, Workspace, WorkspaceAction } from '@/app/workspace/types';
import { ContextMenu } from '@/components/ui/menu/context-menu';
import { ContextMenuItem } from '@/components/ui/menu/context-menu-item';
import { ContextSubmenu } from '@/components/ui/menu/context-submenu';
import { useLocalize } from '@/core/providers';
import { useItemDrag } from './drag';

interface Props {
    kind: 'host' | 'key';
    id: string;
    alias?: string;
    icon: string;
    groups: string[];
    workspace: Workspace | null | undefined;
    onChange: (action: WorkspaceAction) => void;
    onConnect?: (machine: Machine) => void;
    onDelete?: () => void;
    onTrash?: () => void;
    onAssign?: () => void;
    onInstall?: () => void;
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
    workspace,
    onChange,
    onConnect,
    onDelete,
    onTrash,
    onAssign,
    onInstall,
    fingerprint,
    activeGroup,
    disabled,
    children,
}: Props) {
    const { t } = useLocalize();
    const machine = kind === 'host' ? workspace?.machines.find((item) => item.id === id) : undefined;
    const active = workspace?.groups.find((group) => group.id === activeGroup && groups.includes(group.id));
    const canOrganize = kind === 'key' ? !!workspace : !!machine;
    const pointer = useItemDrag(kind, id, !!disabled || !canOrganize);

    const available = groupsFor(kind, workspace?.groups);
    const copyValue = kind === 'key' ? id : alias || machine?.alias;
    const [copyFailed, setCopyFailed] = useState(false);

    async function copy(value: string) {
        const [, error] = await attempt(async () => navigator.clipboard.writeText(value));

        setCopyFailed(!!error);
    }

    function update(nextIcon: string, nextGroups: string[]) {
        if (kind === 'key') {
            onChange({ type: 'update_key', path: id, icon: nextIcon, groups: nextGroups });
        } else if (machine) {
            onChange({
                type: 'update_machine',
                id,
                description: machine.description,
                icon: nextIcon,
                groups: nextGroups,
            });
        }
    }

    const items = (
        <>
            {machine && (
                <>
                    {onConnect && (
                        <ContextMenuItem
                            icon={<SquareTerminal aria-hidden="true" />}
                            onSelect={() => onConnect(machine)}
                        >
                            {t('connections.connect')}
                        </ContextMenuItem>
                    )}
                    <ContextMenuItem
                        icon={machine.favorite ? <StarOff aria-hidden="true" /> : <Star aria-hidden="true" />}
                        onSelect={() => onChange({ type: 'set_favorite', id, favorite: !machine.favorite })}
                    >
                        {t(machine.favorite ? 'organize.unfavorite' : 'organize.favorite')}
                    </ContextMenuItem>
                </>
            )}
            {copyValue && (
                <ContextMenuItem icon={<Copy aria-hidden="true" />} onSelect={() => void copy(copyValue)}>
                    {t(kind === 'key' ? 'organize.copyPath' : 'organize.copyAlias')}
                </ContextMenuItem>
            )}
            {kind === 'key' && fingerprint && (
                <ContextMenuItem icon={<Fingerprint aria-hidden="true" />} onSelect={() => void copy(fingerprint)}>
                    {t('organize.copyFingerprint')}
                </ContextMenuItem>
            )}
            {kind === 'key' && onAssign && (
                <ContextMenuItem icon={<KeyRound aria-hidden="true" />} onSelect={onAssign}>
                    {t('organize.assignHosts')}
                </ContextMenuItem>
            )}
            {onInstall && (
                <ContextMenuItem icon={<MonitorUp aria-hidden="true" />} onSelect={onInstall}>
                    {t('keyInstall.menu')}
                </ContextMenuItem>
            )}
            {(copyValue || (kind === 'key' && (fingerprint || onAssign))) && (active || canOrganize) && (
                <MenuSeparator />
            )}
            {active && (
                <ContextMenuItem
                    icon={<FolderMinus aria-hidden="true" />}
                    onSelect={() => update(icon, toggled(groups, active.id))}
                >
                    {t('organize.removeFrom')} {active.name}
                </ContextMenuItem>
            )}
            {canOrganize && available.length > 0 && (
                <ContextSubmenu icon={<Folder aria-hidden="true" />} label={t('organize.groups')}>
                    {available.map((group) => (
                        <ContextMenuItem
                            key={group.id}
                            icon={groups.includes(group.id) && <Check aria-hidden="true" />}
                            onSelect={() => update(icon, toggled(groups, group.id))}
                        >
                            {group.name}
                        </ContextMenuItem>
                    ))}
                </ContextSubmenu>
            )}
            {canOrganize && (
                <ContextSubmenu icon={<Palette aria-hidden="true" />} label={t('organize.icon')}>
                    <ContextMenuItem
                        icon={<CircleOff aria-hidden="true" />}
                        checked={!icon}
                        onSelect={() => update('', groups)}
                    >
                        {t('organize.none')}
                    </ContextMenuItem>
                    {iconCategories.map((category) => (
                        <ContextSubmenu key={category} label={t(`organize.iconCategories.${category}`)}>
                            {iconGroups[category].map((name) => (
                                <ContextMenuItem
                                    key={name}
                                    icon={<MachineIcon name={name} />}
                                    checked={icon === name}
                                    onSelect={() => update(name, groups)}
                                >
                                    {t(`organize.icons.${name}`)}
                                </ContextMenuItem>
                            ))}
                        </ContextSubmenu>
                    ))}
                </ContextSubmenu>
            )}
            {((kind === 'host' && onDelete) || (kind === 'key' && onTrash)) && (
                <>
                    <MenuSeparator />
                    <ContextMenuItem
                        destructive
                        icon={<Trash2 aria-hidden="true" />}
                        onSelect={kind === 'key' ? onTrash : onDelete}
                    >
                        {t(kind === 'key' ? 'organize.trashKey' : 'organize.deleteHost')}
                    </ContextMenuItem>
                </>
            )}
        </>
    );

    return (
        <ContextMenu
            items={items}
            disabled={
                disabled || (!canOrganize && !onDelete && !copyValue && !(kind === 'key' && (onTrash || onAssign)))
            }
        >
            <div className="group-item" {...pointer}>
                {children}
                {copyFailed && <small role="alert">{t('organize.copyFailed')}</small>}
            </div>
        </ContextMenu>
    );
}
