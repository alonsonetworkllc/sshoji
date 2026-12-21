import { useState } from 'react';
import * as m from 'motion/react-m';
import type { HostReport } from '@/app/hosts/types';
import type { KeyEntry } from '@/app/keys/types';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

function literalIdentity(path: string) {
    if (/[%*?\p{Cc}\u2028\u2029]|\$\{|PRIVATE KEY-----/u.test(path)) return false;

    return path.length * 3 <= 4096 || new TextEncoder().encode(path).length <= 4096;
}

export interface MappingActions {
    report: HostReport | undefined;
    edit: (row: number, path: string, remove: boolean) => void;
}

export function Mappings({ entry, report, edit }: MappingActions & { entry: KeyEntry }) {
    const { t } = useLocalize();
    const [choosing, setChoosing] = useState(false);

    const eligible = (row: number) => {
        const block = report?.blocks[row];

        return (
            block?.kind === 'host' &&
            !block.readOnly &&
            !entry.links.some((link) => link.row === row && link.origin === 'explicit')
        );
    };

    const assignable =
        report &&
        (entry.kind === 'private' || entry.kind === 'public') &&
        (entry.status === 'available' || entry.status === 'locked') &&
        literalIdentity(entry.path) &&
        report.blocks.some((_, row) => eligible(row));

    return (
        <div className="mappings">
            {!entry.links.length && <small>{t('keys.unassigned')}</small>}
            {entry.links.map(({ alias, row, origin, declared }, index) => {
                const block = report?.blocks[row];
                const removable = origin === 'explicit' && block?.kind === 'host' && !block.readOnly;

                return (
                    <div key={index}>
                        <strong>{alias}</strong> <small>{t(`keys.${origin}`)}</small>
                        <code>{declared}</code>
                        {removable && (
                            <m.button type="button" {...press} onClick={() => edit(row, declared, true)}>
                                {t('keys.remove')} {alias}
                            </m.button>
                        )}
                    </div>
                );
            })}
            {assignable && (
                <m.button
                    type="button"
                    aria-label={t('keys.assign') + ' ' + entry.path}
                    aria-expanded={choosing}
                    {...press}
                    onClick={() => setChoosing(!choosing)}
                >
                    {t('keys.assign')}
                </m.button>
            )}
            {assignable && choosing && (
                <select
                    aria-label={t('keys.choose')}
                    defaultValue=""
                    onChange={(event) => {
                        setChoosing(false);
                        edit(Number(event.target.value), entry.path, false);
                    }}
                >
                    <option value="" disabled>
                        {t('keys.choose')}
                    </option>
                    {report.blocks.map((block, row) => {
                        if (!eligible(row)) return null;

                        return (
                            <option key={row} value={row}>
                                {block.aliases.join(' ')} · {block.file}:{block.line}
                            </option>
                        );
                    })}
                </select>
            )}
        </div>
    );
}
