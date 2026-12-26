import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { FavoriteForward } from '@/app/connections/forwards/components/favorite-forward';
import { ForwardDialog } from '@/app/connections/forwards/components/forward-dialog';
import { ForwardRow } from '@/app/connections/forwards/components/forward-row';
import { RemoveForward } from '@/app/connections/forwards/components/remove-forward';
import { TestForward } from '@/app/connections/forwards/components/test-forward';
import { forwardTarget } from '@/app/connections/forwards/rules';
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
                                forward={forward}
                                status={statuses.find(({ listenPort }) => listenPort === forward.listenPort)}
                                revision={revision}
                            >
                                <FavoriteForward forward={forward} save={controls.save} />
                                <TestForward key={forwardTarget(forward)} revision={revision} forward={forward} />
                                <IconButton
                                    label={t('forwards.edit', { port: forward.listenPort })}
                                    aria-haspopup="dialog"
                                    onClick={() => open(forward)}
                                >
                                    <Pencil aria-hidden="true" />
                                </IconButton>
                                <RemoveForward id={machine.id} listenPort={forward.listenPort} save={controls.save} />
                            </ForwardRow>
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
