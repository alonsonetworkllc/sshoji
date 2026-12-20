import type { ColumnDef } from '@tanstack/react-table';
import { Pencil } from 'lucide-react';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import type { HostBlock, Setting } from '@/app/hosts/types';
import type { dataTableFeatures } from '@/components/templates/data-table/data-table';
import { useLocalize } from '@/core/providers';

function searchText(block: HostBlock) {
    let text = block.aliases.join(' ');
    for (const setting of block.settings) {
        if (setting.name !== 'Port') text += `\n${setting.value}`;
    }
    return text;
}

interface ScopeProps {
    block: HostBlock;
    onEdit: (block: HostBlock) => void;
    loading: boolean;
}

function Scope({ block, onEdit, loading }: ScopeProps) {
    const { t } = useLocalize();
    return (
        <div className="scope">
            {block.kind === 'host' ? (
                block.aliases.map((alias, index) => (
                    <div key={index}>
                        <strong>{alias}</strong>
                        {(/[*?]/.test(alias) || alias.startsWith('!')) && (
                            <span className="pattern">{t('hosts.rule')}</span>
                        )}
                    </div>
                ))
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
): ColumnDef<typeof dataTableFeatures, HostBlock>[] {
    return [
        {
            id: 'host',
            accessorFn: searchText,
            enableGlobalFilter: true,
            header: function HostHeader() {
                return useLocalize().t('hosts.host');
            },
            cell: ({ row }) => <Scope block={row.original} onEdit={onEdit} loading={loading} />,
        },
        {
            id: 'destination',
            header: function DestinationHeader() {
                return useLocalize().t('hosts.destination');
            },
            cell: ({ row }) => <Declarations block={row.original} identities={false} />,
        },
        {
            id: 'identity',
            header: function IdentityHeader() {
                return useLocalize().t('hosts.identity');
            },
            cell: ({ row }) => <Declarations block={row.original} identities />,
        },
    ];
}
