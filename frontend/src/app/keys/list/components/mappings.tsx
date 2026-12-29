import { CircleMinus, Plus } from 'lucide-react';
import * as m from 'motion/react-m';
import { TestConnection } from '@/app/connections/template';
import { isConcrete } from '@/app/hosts/rules';
import type { HostBlock, HostReport } from '@/app/hosts/types';
import type { KeyEntry } from '@/app/keys/types';
import { IconButton } from '@/components/ui/button/icon-button';
import { LinkButton } from '@/components/ui/button/link-button';
import { PathName } from '@/components/ui/path/path-name';
import { Hint } from '@/components/ui/tooltip/hint';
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
    const missing = entry.status === 'missing';

    function canRemove({ origin, row }: KeyEntry['links'][number]) {
        const block = report?.blocks[row];

        return origin === 'explicit' && block?.kind === 'host' && !block.readOnly;
    }

    return (
        <div className="mappings">
            {!entry.links.length && <small>{t('keys.unassigned')}</small>}
            {missing && entry.links.some(canRemove) && <p>{t('keys.missingHelp')}</p>}
            {entry.links.map((link, index) => {
                const { alias, row, origin, declared } = link;
                const block = report?.blocks[row];
                const removable = canRemove(link);

                return (
                    <div key={index}>
                        {block && onOpenHost ? (
                            <Hint text={t('hosts.openHost', { alias })}>
                                <LinkButton onClick={() => onOpenHost(block)}>{alias}</LinkButton>
                            </Hint>
                        ) : (
                            <strong>{alias}</strong>
                        )}{' '}
                        <small>{t(`keys.${origin}`)}</small>
                        <div className="mapping-actions">
                            {removable && missing && (
                                <m.button
                                    type="button"
                                    className="danger"
                                    onClick={() => edit(row, declared, true)}
                                    {...press}
                                >
                                    {t('keys.remove', { alias })}
                                </m.button>
                            )}
                            {removable && !missing && (
                                <IconButton
                                    className="danger"
                                    label={t('keys.remove', { alias })}
                                    onClick={() => edit(row, declared, true)}
                                >
                                    <CircleMinus aria-hidden="true" />
                                </IconButton>
                            )}
                            {block && isConcrete(block) && report && entry.kind === 'private' && (
                                <TestConnection revision={report.revision} row={row} path={entry.path} />
                            )}
                        </div>
                        <PathName path={declared} />
                    </div>
                );
            })}
            {assign && (
                <IconButton
                    className="accent"
                    label={`${t('keys.assign')} ${entry.path}`}
                    hint={t('keyList.assignTitle')}
                    onClick={assign}
                >
                    <Plus aria-hidden="true" />
                </IconButton>
            )}
        </div>
    );
}
