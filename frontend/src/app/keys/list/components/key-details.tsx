import { attempt } from '@logosdx/utils';
import { FileKey, LockKeyhole } from 'lucide-react';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import { useState } from 'react';
import { fixKeyPermissions } from '@/app/keys/api';
import type { KeyEntry } from '@/app/keys/types';
import { useLocalize } from '@/core/providers';
import { Mappings, type MappingActions } from './mappings';

export function KeyDetails({
    entry,
    icon,
    report,
    edit,
    assign,
    refreshKeys,
    disabled,
}: MappingActions & {
    entry: KeyEntry;
    icon?: string;
    refreshKeys: () => void;
    disabled: boolean;
}) {
    const { t } = useLocalize();
    const [fixing, setFixing] = useState(false);
    const [failed, setFailed] = useState(false);
    const Glyph = entry.kind === 'private' ? LockKeyhole : FileKey;

    async function fix() {
        setFixing(true);
        setFailed(false);

        const [, error] = await attempt(() => fixKeyPermissions(entry.path));

        setFixing(false);

        if (error) {
            setFailed(true);

            return;
        }

        refreshKeys();
    }

    return (
        <>
            <header>
                <span className="symbol">{icon ? <MachineIcon name={icon} /> : <Glyph aria-hidden="true" />}</span>
                <div>
                    <h2>{entry.path.split(/[/\\]/).pop()}</h2>
                    <small>{t(`keys.${entry.kind}`)}</small>
                </div>
            </header>
            <h3>{t('keys.kind')}</h3>
            <div className="card">
                <div className="status" data-status={entry.status}>
                    {t(entry.status === 'unresolved' ? 'keys.reference' : `keys.${entry.status}`)}
                    {entry.algorithm && <code>{entry.algorithm}</code>}
                </div>
                {entry.reason && <p className="key-reason">{t(`keys.reason.${entry.reason}`)}</p>}
                {entry.kind === 'private' && entry.status === 'unsafe' && entry.path.startsWith('~/.ssh/') && (
                    <button type="button" disabled={disabled || fixing} onClick={fix}>
                        {t(fixing ? 'keyList.fixingPermissions' : 'keyList.fixPermissions')}
                    </button>
                )}
                {failed && <p role="alert">{t('keyList.fixFailed')}</p>}
                <div>
                    <small>{t('keys.path')}</small>
                    <code>{entry.path}</code>
                </div>
                {entry.fingerprint && (
                    <div>
                        <small>{t('keys.fingerprint')}</small>
                        <code>{entry.fingerprint}</code>
                    </div>
                )}
            </div>
            <h3>{t('keys.hosts')}</h3>
            <div className="card">
                <Mappings entry={entry} report={report} edit={edit} assign={assign} />
            </div>
            <p>{t('keys.summary')}</p>
        </>
    );
}
