import type { ColumnDef } from '@tanstack/react-table';
import { Pencil } from 'lucide-react';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import type { HostBlock, Setting } from '@/app/hosts/types';
import type { dataTableFeatures } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';
import type { OrganizationIndex } from '@/app/hosts/list/use-organization';
import { MachineIcon } from '@/app/workspace/organize/icon';

function searchText(block: HostBlock, organization: OrganizationIndex) {
    const aliases = organization.group
        ? block.aliases.filter((alias) => organization.aliases.has(alias))
        : block.aliases;
    let text = aliases.join(' ');
    for (const alias of aliases) {
        const machine = organization.aliases.get(alias);
        if (!machine) continue;
        if (machine.description) text += `\n${machine.description}`;
        for (const id of machine.groups) text += `\n${organization.names.get(id)}`;
    }
    for (const setting of block.settings) {
        if (setting.name !== 'Port') text += `\n${setting.value}`;
    }
    return text;
}

interface HostRow {
    block: HostBlock;
    organization: OrganizationIndex;
}

interface ScopeProps extends HostRow {
    onEdit: (block: HostBlock) => void;
    loading: boolean;
}

function Scope({ block, onEdit, loading, organization }: ScopeProps) {
    const { t } = useLocalize();
    return (
        <div className="scope">
            {block.kind === 'host' ? (
                block.aliases.map((alias, index) => {
                    const machine = organization.aliases.get(alias);
                    if (organization.group && !machine) return null;
                    return (
                        <div key={index} className="alias">
                            {machine?.icon && <MachineIcon name={machine.icon} />}
                            <strong>{alias}</strong>
                            {machine && (
                                <>
                                    <m.button
                                        type="button"
                                        disabled={loading}
                                        onClick={() => organization.select(machine.id)}
                                        aria-label={`${t('hosts.organize')} ${alias}`}
                                        {...press}
                                    >
                                        {t('hosts.organize')}
                                    </m.button>
                                    {machine.description && <small>{machine.description}</small>}
                                    {machine.groups.length > 0 && (
                                        <small>
                                            {machine.groups.map((id) => organization.names.get(id)).join(', ')}
                                        </small>
                                    )}
                                </>
                            )}
                            {(/[*?]/.test(alias) || alias.startsWith('!')) && (
                                <span className="pattern">{t('hosts.rule')}</span>
                            )}
                        </div>
                    );
                })
            ) : (
                <strong>{block.kind === 'match' ? t('hosts.match') : t('hosts.global')}</strong>
            )}
            {block.conditions.length > 0 && (
                <small>
                    {t('hosts.conditions')}: {block.conditions.join(' / ')}
                </small>
            )}
            <small aria-label={t('hosts.source')}>
                {block.file}:{block.line}
            </small>
            {block.readOnly ? (
                <details>
                    <summary>{t('hosts.locked')}</summary>
                    <small>{t(`hosts.reasons.${block.readOnly}`)}</small>
                </details>
            ) : (
                <m.button
                    type="button"
                    disabled={loading}
                    onClick={() => onEdit(block)}
                    aria-label={`${t('hosts.edit')} ${block.aliases.join(' ')}`}
                    {...press}
                >
                    <Pencil aria-hidden="true" />
                    {t('hosts.edit')}
                </m.button>
            )}
        </div>
    );
}

function Declaration({ setting, file }: { setting: Setting; file: string }) {
    const { t } = useLocalize();
    const location = `${setting.file}:${setting.line}`;
    return (
        <div className="declaration">
            {setting.name === 'User' && <small>{t('hosts.user')} </small>}
            {setting.name === 'Port' && <small>{t('hosts.port')} </small>}
            <code title={location}>{setting.value}</code>
            {setting.file !== file && <small> {location}</small>}
        </div>
    );
}

function Declarations({ block, identities }: { block: HostBlock; identities: boolean }) {
    const { t } = useLocalize();
    const settings = block.settings.filter((setting) => (setting.name === 'IdentityFile') === identities);
    return settings.length ? (
        settings.map((setting, index) => <Declaration key={index} setting={setting} file={block.file} />)
    ) : (
        <small>{t('hosts.undeclared')}</small>
    );
}

export function createColumns(
    onEdit: ScopeProps['onEdit'],
    loading: boolean,
): ColumnDef<typeof dataTableFeatures, HostRow>[] {
    return [
        {
            id: 'host',
            accessorFn: ({ block, organization }) => searchText(block, organization),
            enableGlobalFilter: true,
            header: function HostHeader() {
                return useLocalize().t('hosts.host');
            },
            cell: ({ row }) => <Scope {...row.original} onEdit={onEdit} loading={loading} />,
        },
        {
            id: 'destination',
            header: function DestinationHeader() {
                return useLocalize().t('hosts.destination');
            },
            cell: ({ row }) => <Declarations block={row.original.block} identities={false} />,
        },
        {
            id: 'identity',
            header: function IdentityHeader() {
                return useLocalize().t('hosts.identity');
            },
            cell: ({ row }) => <Declarations block={row.original.block} identities />,
        },
    ];
}
