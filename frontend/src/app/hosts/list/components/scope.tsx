import { Pencil } from 'lucide-react';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import type { HostBlock } from '@/app/hosts/types';
import { useLocalize } from '@/core/providers';
import type { OrganizationIndex } from '@/app/hosts/list/use-organization';
import { MachineIcon } from '@/app/workspace/organize/components/icon';

export interface HostRow {
    block: HostBlock;
    organization: OrganizationIndex;
}

interface ScopeProps extends HostRow {
    onEdit: (block: HostBlock) => void;
    loading: boolean;
}

export function Scope({ block, onEdit, loading, organization }: ScopeProps) {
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
