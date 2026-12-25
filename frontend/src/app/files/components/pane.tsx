import { ArrowRightLeft, House } from 'lucide-react';
import * as m from 'motion/react-m';
import { usePlaceName } from '@/app/files/use-place-name';
import type { Pane } from '@/app/files/use-pane';
import type { HostReport } from '@/app/hosts/types';
import type { KeyMappings } from '@/app/workspace/overview/use-workspace';
import type { Workspace } from '@/app/workspace/types';
import { IconButton } from '@/components/ui/button/icon-button';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { FolderPath } from './folder-path';
import { PlaceButton } from './place-button';
import { PaneProblem } from './problem';
import { SelectionDetail } from './selection-detail';
import { FileTree } from './tree';

export interface PaneProps {
    pane: Pane;
    other: Pane;
    report: HostReport | undefined;
    mappings: KeyMappings;
    workspace: Workspace | null | undefined;
    copy: (from: Pane, to: Pane, paths: string[], folder?: string) => void;
    busy: boolean;
}

export function FilePane({ pane, other, report, mappings, workspace, copy, busy }: PaneProps) {
    const { t } = useLocalize();
    const nameOf = usePlaceName();
    const { place, location, problem, opening, selected, enter } = pane;
    const picker = { pane, other, report, workspace };

    if (!place)
        return (
            <section className="pane" aria-label={t('files.choose')}>
                <div className="pane-message">
                    <p>{t('files.empty')}</p>
                    <PlaceButton {...picker} />
                </div>
            </section>
        );

    const name = nameOf(place);

    return (
        <section className="pane" aria-label={t('files.files', { place: name })}>
            <header>
                <PlaceButton {...picker} />
                {location && !problem && (
                    <div className="location">
                        <IconButton label={t('files.home')} onClick={() => enter(location.home)}>
                            <House aria-hidden="true" />
                        </IconButton>
                        <FolderPath path={pane.root} enter={enter} />
                    </div>
                )}
            </header>
            {opening && (
                <div className="pane-message" role="status">
                    <p>{t('files.connecting', { place: name })}</p>
                </div>
            )}
            {problem && <PaneProblem pane={pane} problem={problem} place={place} report={report} mappings={mappings} />}
            {location && !problem && (
                <>
                    <FileTree
                        pane={pane}
                        label={t('files.files', { place: name })}
                        disabled={busy}
                        onDrop={(paths, folder) => copy(other, pane, paths, folder)}
                    />
                    <footer>
                        <SelectionDetail selected={selected.map(({ entry }) => entry)} />
                        {other.place && (
                            <m.button
                                type="button"
                                disabled={busy || !selected.length || !other.location || !!other.problem}
                                onClick={() =>
                                    copy(
                                        pane,
                                        other,
                                        selected.map(({ path }) => path),
                                    )
                                }
                                {...press}
                            >
                                <ArrowRightLeft aria-hidden="true" />
                                <span>{t('files.copyTo', { place: nameOf(other.place) })}</span>
                            </m.button>
                        )}
                    </footer>
                </>
            )}
        </section>
    );
}
