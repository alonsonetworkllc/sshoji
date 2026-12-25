import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ForwardDialog } from '@/app/connections/forwards/components/forward-dialog';
import { ForwardRow } from '@/app/connections/forwards/components/forward-row';
import type { ForwardStatus } from '@/app/connections/types';
import { useDraft, useOrganize, type OrganizeProps } from '@/app/workspace/organize/use-organize';
import type { Forward, Machine } from '@/app/workspace/types';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';
import './style.scss';

interface Props extends Omit<OrganizeProps, 'machine' | 'onClose'> {
    machine: Machine;
    statuses: ForwardStatus[];
}

export function Forwards({ statuses, ...props }: Props) {
    const { machine, workspace, revision, showAlias, disabled, trackDraft } = props;
    const { t } = useLocalize();
    const { controls, saving, error } = useOrganize(props);
    // `null` is a new forward.
    const [draft, setDraft] = useState<Forward | null>();

    useDraft(draft !== undefined, trackDraft);

    function open(forward: Forward | null) {
        controls.cancel();
        setDraft(forward);
    }

    return (
        <section className="forwards" aria-label={`${t('forwards.title')}: ${machine.alias}`}>
            <fieldset disabled={disabled || saving}>
                <header>
                    <h3>
                        {t('forwards.title')}
                        {showAlias && ` · ${machine.alias}`}
                    </h3>
                    {error && draft === undefined && <small role="alert">{t(`organize.errors.${error}`)}</small>}
                    <IconButton
                        className="accent"
                        label={t('forwards.add')}
                        hint={t('forwards.addHint')}
                        aria-haspopup="dialog"
                        onClick={() => open(null)}
                    >
                        <Plus aria-hidden="true" />
                    </IconButton>
                </header>
                {machine.forwards.length > 0 && (
                    <div className="card">
                        {machine.forwards.map((forward) => (
                            <ForwardRow
                                key={forward.listenPort}
                                id={machine.id}
                                forward={forward}
                                status={statuses.find(({ listenPort }) => listenPort === forward.listenPort)}
                                revision={revision}
                                edit={() => open(forward)}
                                save={controls.save}
                            />
                        ))}
                    </div>
                )}
            </fieldset>
            {draft !== undefined && (
                <ForwardDialog
                    machine={machine}
                    machines={workspace.machines}
                    forward={draft}
                    saving={saving}
                    error={error}
                    save={controls.save}
                    close={() => setDraft(undefined)}
                />
            )}
        </section>
    );
}
