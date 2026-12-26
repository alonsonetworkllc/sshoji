import { useState } from 'react';
import { FavoriteForward } from '@/app/connections/forwards/components/favorite-forward';
import { ForwardRow } from '@/app/connections/forwards/components/forward-row';
import { forwardSection, forwardSections } from '@/app/connections/forwards/rules';
import type { ForwardStatus } from '@/app/connections/types';
import type { Organization } from '@/app/hosts/list/use-organization';
import type { Machine } from '@/app/workspace/types';
import { LinkButton } from '@/components/ui/button/link-button';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';

export interface AllForwardsProps {
    local: NonNullable<Organization['local']>;
    statuses: ForwardStatus[];
    error: Organization['error'];
    change: Organization['change'];
    /** An unsaved edit elsewhere, which leaving or saving would interrupt. */
    locked: boolean;
    openHost: (machine: Machine) => void;
}

export function AllForwards({ local, statuses, error, change, locked, openHost }: AllForwardsProps) {
    const { t } = useLocalize();
    const status = new Map(statuses.map((item) => [item.listenPort, item]));

    const saved = local.workspace.machines
        .filter(({ attached }) => attached)
        .flatMap((machine) => machine.forwards.map((forward) => ({ machine, forward })));

    // Rows keep their section until the list closes, so one never moves away from the pointer.
    const [placed] = useState(
        () =>
            new Map(
                saved.map(({ forward }) => [
                    forward.listenPort,
                    forwardSection(forward, status.has(forward.listenPort)),
                ]),
            ),
    );

    if (!saved.length) return <p>{t('forwards.empty')}</p>;

    return (
        <>
            {error && <p role="alert">{t(`organize.errors.${error}`)}</p>}
            {forwardSections.map((section) => {
                const rows = saved.filter(({ forward }) => placed.get(forward.listenPort) === section);
                const title = t(`forwards.sections.${section}`);

                if (!rows.length && section !== 'favorites') return null;

                return (
                    <section key={section} aria-label={title}>
                        <h3>{title}</h3>
                        {!rows.length && <p>{t('forwards.noFavorites')}</p>}
                        {rows.map(({ machine, forward }) => (
                            <ForwardRow
                                key={forward.listenPort}
                                forward={forward}
                                status={status.get(forward.listenPort)}
                                revision={local.revision}
                                host={
                                    <Hint text={t('forwards.openHost')}>
                                        <LinkButton disabled={locked} onClick={() => openHost(machine)}>
                                            {machine.alias}
                                        </LinkButton>
                                    </Hint>
                                }
                            >
                                <FavoriteForward forward={forward} disabled={locked} save={change} />
                            </ForwardRow>
                        ))}
                    </section>
                );
            })}
        </>
    );
}
