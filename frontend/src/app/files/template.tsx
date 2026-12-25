import { ConflictDialog } from '@/app/files/components/conflict-dialog';
import { FilePane } from '@/app/files/components/pane';
import { TransferBar } from '@/app/files/components/transfer-bar';
import { useFiles } from '@/app/files/use-files';
import type { HostReport } from '@/app/hosts/types';
import type { KeyMappings } from '@/app/workspace/overview/use-workspace';
import type { Workspace } from '@/app/workspace/types';
import { SectionHeader } from '@/components/templates/section-header/section-header';
import { useLocalize } from '@/core/providers';
import './style.scss';

interface Props {
    report: HostReport | undefined;
    mappings: KeyMappings;
    workspace: Workspace | null | undefined;
}

export function Files({ report, mappings, workspace }: Props) {
    const { t } = useLocalize();
    const files = useFiles(report);
    const { left, right, copy, conflicts, copying } = files;
    const shared = { report, mappings, workspace, copy, busy: copying };

    return (
        <section className="files" aria-label={t('files.title')}>
            <SectionHeader
                title={t('files.title')}
                disabled={!left.location && !right.location}
                onReload={() => {
                    left.reload();
                    right.reload();
                }}
            />
            <div className="panes">
                <FilePane pane={left} other={right} {...shared} />
                <FilePane pane={right} other={left} {...shared} />
            </div>
            <TransferBar transfer={files} />
            {conflicts && <ConflictDialog names={conflicts} answer={files.answer} close={files.cancel} />}
        </section>
    );
}
