import { useState } from 'react';
import { FolderOpen, Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { Menu, MenuContent, MenuContextTrigger, MenuItem } from '@ui-sdk/react/menu';
import { groupsFor } from '@/app/workspace/rules';
import type { Group, Workspace, WorkspaceAction, WorkspaceError } from '@/app/workspace/types';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';
import { DeleteGroup } from './delete-dialog';
import { registerDropTarget } from './drag';
import { GroupEditor } from './editor';
import { GroupIcon } from './group-icon';
import './style.scss';

interface Props {
    workspace: Workspace;
    kind: 'host' | 'key';
    selected: string;
    onSelect: (id: string) => void;
    onChange: (action: WorkspaceAction, committed?: () => void) => void;
    saving?: boolean;
    error?: WorkspaceError | null;
    disabled?: boolean;
    onDetached?: () => void;
}

export function GroupFilters({
    workspace,
    kind,
    selected,
    onSelect,
    onChange,
    disabled,
    onDetached,
    saving,
    error,
}: Props) {
    const { t } = useLocalize();
    const [editing, setEditing] = useState<Group | null | undefined>();
    const [deleting, setDeleting] = useState<Group>();
    const groups = groupsFor(kind, workspace.groups);
    const detached = workspace.machines.filter((machine) => !machine.attached).length;

    function add(group: Group, item: { kind: 'host' | 'key'; ids: string[] }) {
        if (item.kind !== kind) return;

        const ids = [...new Set(item.ids)].filter((id) => {
            if (kind === 'host') {
                const machine = workspace.machines.find((value) => value.id === id);

                return machine?.attached && !machine.groups.includes(group.id);
            }

            return id && !workspace.keys?.find((value) => value.path === id)?.groups.includes(group.id);
        });

        if (ids.length) onChange({ type: 'add_group_items', group: group.id, kind, ids });
    }

    return (
        <nav aria-label={t('hosts.filter')} className="groups">
            <header>
                <h2>{t('organize.groups')}</h2>
                <IconButton label={t('organize.newGroup')} disabled={disabled} onClick={() => setEditing(null)}>
                    <Plus aria-hidden="true" />
                </IconButton>
            </header>
            <button type="button" disabled={disabled} aria-pressed={selected === ''} onClick={() => onSelect('')}>
                <Layers aria-hidden="true" />
                <span>{t('hosts.allGroups')}</span>
            </button>
            {groups.map((group) => (
                <Menu key={group.id}>
                    <MenuContextTrigger
                        ref={(element) =>
                            registerDropTarget(element, (item) => {
                                if (!disabled) add(group, item);
                            })
                        }
                        disabled={disabled}
                    >
                        <button
                            type="button"
                            disabled={disabled}
                            aria-pressed={selected === group.id}
                            onClick={() => onSelect(group.id)}
                        >
                            <GroupIcon icon={group.icon} color={group.color} />
                            <span>{group.name}</span>
                        </button>
                    </MenuContextTrigger>
                    <MenuContent>
                        <MenuItem value="edit" onSelect={() => setEditing(group)}>
                            <Pencil aria-hidden="true" /> {t('organize.editGroup')}
                        </MenuItem>
                        <MenuItem className="destructive" value="delete" onSelect={() => setDeleting(group)}>
                            <Trash2 aria-hidden="true" /> {t('organize.deleteGroup')}
                        </MenuItem>
                    </MenuContent>
                </Menu>
            ))}
            <button
                type="button"
                disabled={disabled}
                aria-pressed={selected === 'ungrouped'}
                onClick={() => onSelect('ungrouped')}
            >
                <FolderOpen aria-hidden="true" />
                <span>{t('hosts.ungrouped')}</span>
            </button>
            {kind === 'host' && detached > 0 && onDetached && (
                <button className="manage" type="button" disabled={disabled} onClick={onDetached}>
                    {t('organize.detached')} ({detached})
                </button>
            )}
            {editing !== undefined && (
                <GroupEditor
                    key={editing?.id ?? 'new'}
                    group={editing}
                    saving={saving}
                    error={error}
                    close={() => setEditing(undefined)}
                    onChange={onChange}
                />
            )}
            {deleting && (
                <DeleteGroup
                    saving={saving}
                    error={error}
                    close={() => setDeleting(undefined)}
                    remove={() =>
                        onChange({ type: 'delete_group', id: deleting.id }, () => {
                            if (selected === deleting.id) onSelect('');

                            setDeleting(undefined);
                        })
                    }
                />
            )}
        </nav>
    );
}
