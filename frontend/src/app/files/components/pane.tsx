import { ArrowRightLeft, House } from 'lucide-react';
import { useState } from 'react';
import { usePlaceName } from '@/app/files/use-place-name';
import type { Pane } from '@/app/files/use-pane';
import type { HostReport } from '@/app/hosts/types';
import type { KeyMappings } from '@/app/workspace/overview/use-workspace';
import type { Workspace } from '@/app/workspace/types';
import { IconButton } from '@/components/ui/button/icon-button';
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
    const [failure, setFailure] = useState<string>();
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
    const destination = other.place && other.location && !other.problem ? nameOf(other.place) : undefined;

    function copySelected() {
        copy(
            pane,
            other,
            selected.map(({ path }) => path),
        );
    }

    return (
        <section
            className="pane"
            aria-label={t('files.files', { place: name })}
            onPointerDownCapture={() => setFailure(undefined)}
        >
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
                        destination={destination}
                        onDrop={(paths, folder) => copy(other, pane, paths, folder)}
                        onCopy={copySelected}
                        onFailure={setFailure}
                    />
                    <footer>
                        {failure ? (
                            <small role="alert">{failure}</small>
                        ) : (
                            <SelectionDetail selected={selected.map(({ entry }) => entry)} />
                        )}
                        {other.place && (
                            <IconButton
                                className="accent"
                                label={t('files.copyFrom', { from: name, to: nameOf(other.place) })}
                                disabled={busy || !selected.length || !destination}
                                onClick={copySelected}
                            >
                                <ArrowRightLeft aria-hidden="true" />
                            </IconButton>
                        )}
                    </footer>
                </>
            )}
        </section>
    );
}
