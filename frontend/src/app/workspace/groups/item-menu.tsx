import { useState, type ReactNode } from 'react';
import { attempt } from '@logosdx/utils';
import {
    Menu,
    MenuContent,
    MenuContextTrigger,
    MenuItem,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
} from '@ui-sdk/react/menu';
import {
    Check,
    ChevronRight,
    CircleOff,
    Copy,
    Fingerprint,
    Folder,
    FolderMinus,
    KeyRound,
    Palette,
    Trash2,
} from 'lucide-react';
import { iconCategories, iconGroups, MachineIcon } from '@/app/workspace/organize/components/icon';
import type { Workspace, WorkspaceAction } from '@/app/workspace/types';
import { useLocalize } from '@/core/providers';
import { usePointerDrag } from './drag';

interface Props {
    kind: 'host' | 'key';
    id: string;
    alias?: string;
    icon: string;
    groups: string[];
    workspace: Workspace | null | undefined;
    onChange: (action: WorkspaceAction) => void;
    onDelete?: () => void;
    onTrash?: () => void;
    onAssign?: () => void;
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
    onDelete,
    onTrash,
    onAssign,
    fingerprint,
    activeGroup,
    disabled,
    children,
}: Props) {
    const { t } = useLocalize();
    const machine = kind === 'host' ? workspace?.machines.find((item) => item.id === id) : undefined;
    const active = workspace?.groups.find((group) => group.id === activeGroup && groups.includes(group.id));
    const canOrganize = kind === 'key' ? !!workspace : !!machine;
    const pointer = usePointerDrag(kind, id, !!disabled || !canOrganize);

    const available = workspace?.groups.filter((group) =>
        kind === 'host' ? group.hosts !== false : group.keys !== false,
    );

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

    return (
        <Menu>
            <MenuContextTrigger
                disabled={
                    disabled || (!canOrganize && !onDelete && !copyValue && !(kind === 'key' && (onTrash || onAssign)))
                }
                className="group-item"
                {...pointer}
            >
                {children}
                {copyFailed && <small role="alert">{t('organize.copyFailed')}</small>}
            </MenuContextTrigger>
            <MenuContent className="group-menu">
                {copyValue && (
                    <MenuItem value="copy" onSelect={() => void copy(copyValue)}>
                        <Copy aria-hidden="true" />
                        <span>{t(kind === 'key' ? 'organize.copyPath' : 'organize.copyAlias')}</span>
                    </MenuItem>
                )}
                {kind === 'key' && fingerprint && (
                    <MenuItem value="copy-fingerprint" onSelect={() => void copy(fingerprint)}>
                        <Fingerprint aria-hidden="true" />
                        <span>{t('organize.copyFingerprint')}</span>
                    </MenuItem>
                )}
                {kind === 'key' && onAssign && (
                    <MenuItem value="assign" onSelect={onAssign}>
                        <KeyRound aria-hidden="true" />
                        <span>{t('organize.assignHosts')}</span>
                    </MenuItem>
                )}
                {(copyValue || (kind === 'key' && (fingerprint || onAssign))) && (active || canOrganize) && (
                    <MenuSeparator />
                )}
                {active && (
                    <MenuItem
                        value="remove-active"
                        onSelect={() =>
                            update(
                                icon,
                                groups.filter((id) => id !== active.id),
                            )
                        }
                    >
                        <FolderMinus aria-hidden="true" />
                        <span>
                            {t('organize.removeFrom')} {active.name}
                        </span>
                    </MenuItem>
                )}
                {canOrganize && !!available?.length && (
                    <MenuSub>
                        <MenuSubTrigger>
                            <Folder aria-hidden="true" />
                            <span>{t('organize.groups')}</span>
                            <ChevronRight className="trailing" aria-hidden="true" />
                        </MenuSubTrigger>
                        <MenuSubContent className="group-menu">
                            {available.map((group) => (
                                <MenuItem
                                    key={group.id}
                                    value={group.id}
                                    onSelect={() =>
                                        update(
                                            icon,
                                            groups.includes(group.id)
                                                ? groups.filter((value) => value !== group.id)
                                                : [...groups, group.id],
                                        )
                                    }
                                >
                                    <span className="mark">
                                        {groups.includes(group.id) && <Check aria-hidden="true" />}
                                    </span>
                                    <span>{group.name}</span>
                                </MenuItem>
                            ))}
                        </MenuSubContent>
                    </MenuSub>
                )}
                {canOrganize && (
                    <MenuSub>
                        <MenuSubTrigger>
                            <Palette aria-hidden="true" />
                            <span>{t('organize.icon')}</span>
                            <ChevronRight className="trailing" aria-hidden="true" />
                        </MenuSubTrigger>
                        <MenuSubContent className="group-menu">
                            <MenuItem value="icon:none" onSelect={() => update('', groups)}>
                                <CircleOff aria-hidden="true" />
                                <span>{t('organize.none')}</span>
                                {!icon && <Check className="trailing" aria-hidden="true" />}
                            </MenuItem>
                            {iconCategories.map((category) => (
                                <MenuSub key={category}>
                                    <MenuSubTrigger>
                                        <span className="mark" />
                                        <span>{t(`organize.iconCategories.${category}`)}</span>
                                        <ChevronRight className="trailing" aria-hidden="true" />
                                    </MenuSubTrigger>
                                    <MenuSubContent className="group-menu">
                                        {iconGroups[category].map((name) => (
                                            <MenuItem
                                                key={name}
                                                value={`icon:${name}`}
                                                onSelect={() => update(name, groups)}
                                            >
                                                <MachineIcon name={name} />
                                                <span>{t(`organize.icons.${name}`)}</span>
                                                {icon === name && <Check className="trailing" aria-hidden="true" />}
                                            </MenuItem>
                                        ))}
                                    </MenuSubContent>
                                </MenuSub>
                            ))}
                        </MenuSubContent>
                    </MenuSub>
                )}
                {((kind === 'host' && onDelete) || (kind === 'key' && onTrash)) && (
                    <>
                        <MenuSeparator />
                        <MenuItem className="destructive" value="delete" onSelect={kind === 'key' ? onTrash : onDelete}>
                            <Trash2 aria-hidden="true" />
                            <span>{t(kind === 'key' ? 'organize.trashKey' : 'organize.deleteHost')}</span>
                        </MenuItem>
                    </>
                )}
            </MenuContent>
        </Menu>
    );
}
