import { ChevronsUpDown, Laptop, Server } from 'lucide-react';
import * as m from 'motion/react-m';
import { useState } from 'react';
import type { Pane } from '@/app/files/use-pane';
import { usePlaceName } from '@/app/files/use-place-name';
import { isConcrete } from '@/app/hosts/rules';
import type { HostReport } from '@/app/hosts/types';
import { GroupedPicker } from '@/app/workspace/groups/grouped-picker';
import { groupsFor } from '@/app/workspace/rules';
import type { Workspace } from '@/app/workspace/types';
import { Hint } from '@/components/ui/tooltip/hint';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface Props {
    pane: Pane;
    other: Pane;
    report: HostReport | undefined;
    workspace: Workspace | null | undefined;
}

/** Shows which place a side holds, and offers every place the other side does not hold. */
export function PlaceButton({ pane: { place, open }, other, report, workspace }: Props) {
    const { t } = useLocalize();
    const nameOf = usePlaceName();
    const [choosing, setChoosing] = useState(false);

    const hosts = (report?.blocks ?? []).filter(isConcrete).map(({ aliases: [alias], settings }) => ({
        id: `host:${alias}`,
        alias,
        label: alias,
        detail: settings.find(({ name }) => name === 'HostName')?.value,
        icon: <Server />,
        groups: workspace?.machines.find((machine) => machine.attached && machine.alias === alias)?.groups ?? [],
    }));

    const device = { id: 'local', alias: undefined, label: t('files.thisDevice'), icon: <Laptop /> };
    const places = [device, ...hosts].filter(({ id }) => id !== other.place?.id);

    function choose(id: string) {
        const next = places.find((item) => item.id === id);

        setChoosing(false);

        if (next && id !== place?.id) void open({ id, alias: next.alias });
    }

    return (
        <>
            <Hint text={t(place ? 'files.changeHint' : 'files.chooseHint')}>
                <m.button
                    type="button"
                    className={place ? 'place' : 'primary'}
                    aria-haspopup="dialog"
                    aria-label={place && t('files.change', { place: nameOf(place) })}
                    onClick={() => setChoosing(true)}
                    {...press}
                >
                    {place?.alias ? <Server aria-hidden="true" /> : place && <Laptop aria-hidden="true" />}
                    <span>{place ? nameOf(place) : t('files.choose')}</span>
                    {place && <ChevronsUpDown aria-hidden="true" />}
                </m.button>
            </Hint>
            {choosing && (
                <GroupedPicker
                    title={t('files.chooseTitle')}
                    searchLabel={t('files.search')}
                    empty={t('files.noHosts')}
                    items={places}
                    groups={groupsFor('host', workspace?.groups)}
                    onSelect={choose}
                    close={() => setChoosing(false)}
                />
            )}
        </>
    );
}
