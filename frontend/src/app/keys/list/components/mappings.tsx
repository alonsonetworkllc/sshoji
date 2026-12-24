import { Plus, Trash2 } from 'lucide-react';
import * as m from 'motion/react-m';
import { TestConnection } from '@/app/connections/template';
import type { HostBlock, HostReport } from '@/app/hosts/types';
import type { KeyEntry } from '@/app/keys/types';
import { Hint } from '@/components/ui/tooltip/hint';
import { PathName } from '@/components/ui/path/path-name';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

export interface MappingActions {
    report: HostReport | undefined;
    edit: (row: number, path: string, remove: boolean) => void;
    assign?: () => void;
    onOpenHost?: (block: HostBlock) => void;
}

export function Mappings({ entry, report, edit, assign, onOpenHost }: MappingActions & { entry: KeyEntry }) {
    const { t } = useLocalize();

    return (
        <div className="mappings">
            {!entry.links.length && <small>{t('keys.unassigned')}</small>}
            {entry.links.map(({ alias, row, origin, declared }, index) => {
                const block = report?.blocks[row];
                const removable = origin === 'explicit' && block?.kind === 'host' && !block.readOnly;
                const concrete = block?.kind === 'host' && block.aliases.length === 1 && !/[*?!]/.test(alias);

                return (
                    <div key={index}>
                        {block && onOpenHost ? (
                            <button type="button" className="host-link" onClick={() => onOpenHost(block)}>
                                {alias}
                            </button>
                        ) : (
                            <strong>{alias}</strong>
                        )}{' '}
                        <small>{t(`keys.${origin}`)}</small>
                        <div className="mapping-actions">
                            {removable && (
                                <Hint text={`${t('keys.remove')} ${alias}`}>
                                    <m.button
                                        type="button"
                                        aria-label={`${t('keys.remove')} ${alias}`}
                                        {...press}
                                        onClick={() => edit(row, declared, true)}
                                    >
                                        <Trash2 aria-hidden="true" />
                                    </m.button>
                                </Hint>
                            )}
                            {concrete && report && entry.kind === 'private' && (
                                <TestConnection revision={report.revision} row={row} path={entry.path} />
                            )}
                        </div>
                        <PathName path={declared} />
                    </div>
                );
            })}
            {assign && (
                <Hint text={t('keys.assign')}>
                    <m.button
                        className="add"
                        type="button"
                        aria-label={`${t('keys.assign')} ${entry.path}`}
                        {...press}
                        onClick={assign}
                    >
                        <Plus aria-hidden="true" />
                    </m.button>
                </Hint>
            )}
        </div>
    );
}
