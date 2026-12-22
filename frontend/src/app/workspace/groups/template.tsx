import { useState } from 'react';
import { Folder, FolderOpen, Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { Menu, MenuContent, MenuContextTrigger, MenuItem } from '@ui-sdk/react/menu';
import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import type { Group, Workspace, WorkspaceAction, WorkspaceError } from '@/app/workspace/types';
import { FormActions } from '@/components/ui/field/actions';
import { useLocalize } from '@/core/providers';
import { registerDropTarget } from './drag';
import { GroupEditor } from './editor';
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
    const groups = workspace.groups.filter((group) => (kind === 'host' ? group.hosts !== false : group.keys !== false));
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
                <button
                    type="button"
                    aria-label={t('organize.newGroup')}
                    disabled={disabled}
                    onClick={() => setEditing(null)}
                >
                    <Plus aria-hidden="true" />
                </button>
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
                            <span className={`group-icon ${group.color ?? ''}`}>
                                {group.icon ? <MachineIcon name={group.icon} /> : <Folder aria-hidden="true" />}
                            </span>
                            <span>{group.name}</span>
                        </button>
                    </MenuContextTrigger>
                    <MenuContent className="group-menu">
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
                <Dialog
                    open
                    container={document.body}
                    dismissible={!saving}
                    onOpenChange={(open) => {
                        if (!open && !saving) setDeleting(undefined);
                    }}
                >
                    <DialogBackdrop className="group-shade" />
                    <DialogContent
                        className="group-editor action-dialog"
                        inline={!('showPopover' in HTMLElement.prototype)}
                    >
                        <DialogTitle>{t('organize.deleteGroup')}</DialogTitle>
                        <div className="form-body">
                            <p>{t('organize.remove')}</p>
                        </div>
                        <FormActions>
                            {error && <p role="alert">{t(`organize.errors.${error}`)}</p>}
                            <button type="button" disabled={saving} onClick={() => setDeleting(undefined)}>
                                {t('organize.cancel')}
                            </button>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                    onChange({ type: 'delete_group', id: deleting.id }, () => {
                                        if (selected === deleting.id) onSelect('');

                                        setDeleting(undefined);
                                    })
                                }
                            >
                                {t('organize.confirm')}
                            </button>
                        </FormActions>
                    </DialogContent>
                </Dialog>
            )}
        </nav>
    );
}
