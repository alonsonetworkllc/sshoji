import { Folder, FolderOpen, Layers, Settings2 } from 'lucide-react';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import type { useHostList } from '@/app/hosts/list/use-host-list';

interface Props {
    hosts: ReturnType<typeof useHostList>;
    editingKey?: boolean;
}

export function GroupFilters({ hosts, editingKey }: Props) {
    const { t } = useLocalize();
    const { workspace, index, setFilter, editor } = hosts.organization;

    if (!workspace) return null;

    const disabled = hosts.loading || !!editingKey || !!hosts.session || !!editor;

    const items = [
        { id: '', name: t('hosts.allGroups') },
        ...workspace.groups,
        { id: 'ungrouped', name: t('hosts.ungrouped') },
    ];

    return (
        <nav aria-label={t('hosts.filter')} className="groups">
            <h2>{t('organize.groups')}</h2>
            {items.map(({ id, name }) => {
                let Glyph = id ? Folder : Layers;

                if (id === 'ungrouped') Glyph = FolderOpen;

                return (
                    <m.button
                        type="button"
                        key={id}
                        title={name}
                        disabled={disabled}
                        aria-pressed={index.group === id}
                        onClick={() => setFilter(id)}
                        {...press}
                    >
                        <Glyph aria-hidden="true" />
                        <span>{name}</span>
                    </m.button>
                );
            })}
            <m.button
                className="manage"
                type="button"
                disabled={disabled}
                onClick={() => index.select(null)}
                {...press}
            >
                <Settings2 aria-hidden="true" />
                {t('hosts.manage')}
            </m.button>
            {index.detached > 0 && (
                <small>
                    {t('hosts.detached')}: {index.detached}
                </small>
            )}
        </nav>
    );
}
