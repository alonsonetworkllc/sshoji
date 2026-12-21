import { FileKey, KeyRound } from 'lucide-react';
import type { KeyEntry } from '@/app/keys/types';
import { useLocalize } from '@/core/providers';
import { Mappings, type MappingActions } from './mappings';

export function KeyDetails({ entry, report, edit }: MappingActions & { entry: KeyEntry }) {
    const { t } = useLocalize();
    const Glyph = entry.kind === 'private' ? KeyRound : FileKey;

    return (
        <>
            <header>
                <span className="symbol">
                    <Glyph aria-hidden="true" />
                </span>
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
                <Mappings entry={entry} report={report} edit={edit} />
            </div>
            <p>{t('keys.summary')}</p>
        </>
    );
}
