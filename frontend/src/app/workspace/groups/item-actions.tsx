import { MenuSeparator } from '@ui-sdk/react/menu';
import {
    Check,
    CircleOff,
    Copy,
    Fingerprint,
    Folder,
    FolderMinus,
    KeyRound,
    Minus,
    MonitorUp,
    Palette,
    SquareTerminal,
    Star,
    StarOff,
    Trash2,
} from 'lucide-react';
import { iconCategories, iconGroups, MachineIcon } from '@/app/workspace/organize/components/icon';
import { groupsFor, organizable } from '@/app/workspace/rules';
import type { ItemKind, Machine, OrganizedItem, Workspace, WorkspaceAction } from '@/app/workspace/types';
import { ContextMenuItem } from '@/components/ui/menu/context-menu-item';
import { ContextSubmenu } from '@/components/ui/menu/context-submenu';
import { useLocalize } from '@/core/providers';

export interface ItemHandlers {
    onChange: (action: WorkspaceAction) => void;
    onConnect?: (machines: Machine[]) => void;
    onDelete?: () => void;
    onTrash?: () => void;
    onAssign?: () => void;
    onInstall?: () => void;
}

interface Props extends ItemHandlers {
    kind: ItemKind;
    /** Runs only while the menu is open, because every selected row has one. */
    load: () => OrganizedItem[];
    workspace: Workspace | null | undefined;
    fingerprint?: string | null;
    activeGroup?: string;
    copy: (value: string) => void;
}

/** The actions of a right-clicked row, or of every selected row when it is one of them. */
export function ItemActions({
    kind,
    load,
    workspace,
    fingerprint,
    activeGroup,
    copy,
    onChange,
    onConnect,
    onDelete,
    onTrash,
    onAssign,
    onInstall,
}: Props) {
    const { t } = useLocalize();
    const items = load();
    const { owned, machines } = organizable(kind, items, workspace);
    const many = items.length > 1;
    const ids = owned.map(({ id }) => id);
    const favorite = machines.every((machine) => machine.favorite);

    const active = workspace?.groups.find(
        ({ id }) => id === activeGroup && owned.some(({ groups }) => groups.includes(id)),
    );

    const available = groupsFor(kind, workspace?.groups);
    const icon = owned.every((item) => item.icon === owned[0].icon) ? owned[0]?.icon : undefined;
    const names = items.flatMap((item) => item.copy ?? []);
    const removable = items.filter((item) => item.removable).length;
    const remove = kind === 'key' ? onTrash : onDelete;

    const labels = {
        host: {
            copy: t(names.length > 1 ? 'organize.copyAliases' : 'organize.copyAlias', { count: names.length }),
            remove: t(removable > 1 ? 'organize.deleteHosts' : 'organize.deleteHost', { count: removable }),
        },
        key: {
            copy: t(names.length > 1 ? 'organize.copyPaths' : 'organize.copyPath', { count: names.length }),
            remove: t(removable > 1 ? 'organize.trashKeys' : 'organize.trashKey', { count: removable }),
        },
    }[kind];

    const setIcon = (name: string) => onChange({ type: 'set_icon', kind, ids, icon: name });

    function setGroup(group: string, member: boolean) {
        onChange({ type: member ? 'add_group_items' : 'remove_group_items', group, kind, ids });
    }

    function membership(group: string) {
        const members = owned.filter(({ groups }) => groups.includes(group)).length;

        if (members === owned.length) return 'all';

        return members ? 'some' : 'none';
    }

    return (
        <>
            {machines.length > 0 && (
                <>
                    {onConnect && (
                        <ContextMenuItem
                            icon={<SquareTerminal aria-hidden="true" />}
                            onSelect={() => onConnect(machines)}
                        >
                            {t(machines.length > 1 ? 'connections.connectAll' : 'connections.connect', {
                                count: machines.length,
                            })}
                        </ContextMenuItem>
                    )}
                    <ContextMenuItem
                        icon={favorite ? <StarOff aria-hidden="true" /> : <Star aria-hidden="true" />}
                        onSelect={() => onChange({ type: 'set_favorite', ids, favorite: !favorite })}
                    >
                        {t(favorite ? 'organize.unfavorite' : 'organize.favorite')}
                    </ContextMenuItem>
                </>
            )}
            {names.length > 0 && (
                <ContextMenuItem icon={<Copy aria-hidden="true" />} onSelect={() => copy(names.join('\n'))}>
                    {labels.copy}
                </ContextMenuItem>
            )}
            {kind === 'key' && !many && (
                <>
                    {fingerprint && (
                        <ContextMenuItem icon={<Fingerprint aria-hidden="true" />} onSelect={() => copy(fingerprint)}>
                            {t('organize.copyFingerprint')}
                        </ContextMenuItem>
                    )}
                    {onAssign && (
                        <ContextMenuItem icon={<KeyRound aria-hidden="true" />} onSelect={onAssign}>
                            {t('organize.assignHosts')}
                        </ContextMenuItem>
                    )}
                    {onInstall && (
                        <ContextMenuItem icon={<MonitorUp aria-hidden="true" />} onSelect={onInstall}>
                            {t('keyInstall.menu')}
                        </ContextMenuItem>
                    )}
                </>
            )}
            {owned.length > 0 && (
                <>
                    <MenuSeparator />
                    {active && (
                        <ContextMenuItem
                            icon={<FolderMinus aria-hidden="true" />}
                            onSelect={() => setGroup(active.id, false)}
                        >
                            {t('organize.removeFrom')} {active.name}
                        </ContextMenuItem>
                    )}
                    {available.length > 0 && (
                        <ContextSubmenu icon={<Folder aria-hidden="true" />} label={t('organize.groups')}>
                            {available.map((group) => {
                                const state = membership(group.id);

                                return (
                                    <ContextMenuItem
                                        key={group.id}
                                        icon={
                                            (state === 'all' && <Check aria-hidden="true" />) ||
                                            (state === 'some' && <Minus aria-hidden="true" />)
                                        }
                                        onSelect={() => setGroup(group.id, state !== 'all')}
                                    >
                                        {group.name}
                                    </ContextMenuItem>
                                );
                            })}
                        </ContextSubmenu>
                    )}
                    <ContextSubmenu icon={<Palette aria-hidden="true" />} label={t('organize.icon')}>
                        <ContextMenuItem
                            icon={<CircleOff aria-hidden="true" />}
                            checked={icon === ''}
                            onSelect={() => setIcon('')}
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
                                        onSelect={() => setIcon(name)}
                                    >
                                        {t(`organize.icons.${name}`)}
                                    </ContextMenuItem>
                                ))}
                            </ContextSubmenu>
                        ))}
                    </ContextSubmenu>
                </>
            )}
            {remove && removable > 0 && (
                <>
                    <MenuSeparator />
                    <ContextMenuItem destructive icon={<Trash2 aria-hidden="true" />} onSelect={remove}>
                        {labels.remove}
                    </ContextMenuItem>
                </>
            )}
        </>
    );
}
