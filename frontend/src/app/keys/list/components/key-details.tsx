import { attempt } from '@logosdx/utils';
import type { Organization } from '@/app/hosts/list/use-organization';
import type { KeyMetadata } from '@/app/workspace/types';
import { AppearanceButton } from '@/app/workspace/organize/components/appearance-button';
import { AppearanceDialog } from '@/app/workspace/organize/components/appearance-dialog';
import { useState } from 'react';
import { MonitorUp } from 'lucide-react';
import { fixKeyPermissions } from '@/app/keys/api';
import { keyGlyph } from '@/app/keys/rules';
import type { KeyEntry } from '@/app/keys/types';
import { baseName } from '@/core/path';
import { IconButton } from '@/components/ui/button/icon-button';
import { CopyButton } from '@/components/ui/copy/copy-button';
import { CopyRow } from './copy-row';
import { useLocalize } from '@/core/providers';
import { Mappings, type MappingActions } from './mappings';

export function KeyDetails({
    entry,
    metadata,
    organization,
    report,
    edit,
    assign,
    install,
    onOpenHost,
    refreshKeys,
    disabled,
}: MappingActions & {
    entry: KeyEntry;
    metadata?: KeyMetadata;
    organization?: Organization;
    /** Left out when the key has no public half to install. */
    install?: () => void;
    refreshKeys: () => void;
    disabled: boolean;
}) {
    const { t } = useLocalize();
    const [appearance, setAppearance] = useState(false);
    const [fixing, setFixing] = useState(false);
    const [failed, setFailed] = useState(false);
    const Glyph = keyGlyph(entry.kind);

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
                        fallback={Glyph}
                        disabled={disabled || fixing || organization.saving}
                        open={() => setAppearance(true)}
                    />
                ) : (
                    <span className="symbol">
                        <Glyph aria-hidden="true" />
                    </span>
                )}
                <div className="title">
                    <div className="heading">
                        <h2>{baseName(entry.path)}</h2>
                        <CopyButton value={baseName(entry.path)} name={t('keys.fileName')} />
                    </div>
                    <small>{t(`keys.${entry.kind}`)}</small>
                </div>
                {install && (
                    <div className="actions">
                        <IconButton
                            className="accent"
                            label={t('keyInstall.menu')}
                            disabled={disabled}
                            onClick={install}
                        >
                            <MonitorUp aria-hidden="true" />
                        </IconButton>
                    </div>
                )}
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
                <CopyRow name={t('keys.path')} value={entry.path} />
                {entry.fingerprint && <CopyRow name={t('keys.fingerprint')} value={entry.fingerprint} />}
            </div>
            <h3>{t('keys.hosts')}</h3>
            <div className="card">
                <Mappings entry={entry} report={report} edit={edit} assign={assign} onOpenHost={onOpenHost} />
            </div>
            <p>{t('keys.summary')}</p>
        </>
    );
}
