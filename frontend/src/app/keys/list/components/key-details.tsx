import { attempt } from '@logosdx/utils';
import { FileKey, LockKeyhole } from 'lucide-react';
import type { Organization } from '@/app/hosts/list/use-organization';
import type { KeyMetadata } from '@/app/workspace/types';
import { AppearanceButton } from '@/app/workspace/organize/components/appearance-button';
import { AppearanceDialog } from '@/app/workspace/organize/components/appearance-dialog';
import { useState } from 'react';
import { fixKeyPermissions } from '@/app/keys/api';
import type { KeyEntry } from '@/app/keys/types';
import { CopyButton } from '@/components/ui/copy/copy-button';
import { useLocalize } from '@/core/providers';
import { Mappings, type MappingActions } from './mappings';

export function KeyDetails({
    entry,
    metadata,
    organization,
    report,
    edit,
    assign,
    onOpenHost,
    refreshKeys,
    disabled,
}: MappingActions & {
    entry: KeyEntry;
    metadata?: KeyMetadata;
    organization?: Organization;
    refreshKeys: () => void;
    disabled: boolean;
}) {
    const { t } = useLocalize();
    const [appearance, setAppearance] = useState(false);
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
            <header className="subject">
                {organization?.workspace ? (
                    <AppearanceButton
                        icon={metadata?.icon}
                        color={metadata?.color}
                        fallback={<Glyph aria-hidden="true" />}
                        disabled={disabled || fixing || organization.saving}
                        open={() => setAppearance(true)}
                    />
                ) : (
                    <span className="symbol">
                        <Glyph aria-hidden="true" />
                    </span>
                )}
                <div>
                    <h2>{entry.path.split(/[/\\]/).pop()}</h2>
                    <small>{t(`keys.${entry.kind}`)}</small>
                </div>
            </header>
            {appearance && organization?.workspace && (
                <AppearanceDialog
                    icon={metadata?.icon ?? ''}
                    color={metadata?.color}
                    saving={organization.saving}
                    error={organization.error}
                    close={() => setAppearance(false)}
                    apply={(icon, color) => {
                        organization.change(
                            { type: 'update_key', path: entry.path, icon, color, groups: metadata?.groups ?? [] },
                            () => setAppearance(false),
                        );
                    }}
                />
            )}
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
                <div className="copyable">
                    <div>
                        <small>{t('keys.path')}</small>
                        <code>{entry.path}</code>
                    </div>
                    <CopyButton value={entry.path} name={t('keys.path')} />
                </div>
                {entry.fingerprint && (
                    <div className="copyable">
                        <div>
                            <small>{t('keys.fingerprint')}</small>
                            <code>{entry.fingerprint}</code>
                        </div>
                        <CopyButton value={entry.fingerprint} name={t('keys.fingerprint')} />
                    </div>
                )}
            </div>
            <h3>{t('keys.hosts')}</h3>
            <div className="card">
                <Mappings entry={entry} report={report} edit={edit} assign={assign} onOpenHost={onOpenHost} />
            </div>
            <p>{t('keys.summary')}</p>
        </>
    );
}
