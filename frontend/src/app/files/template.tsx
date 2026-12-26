import type { ReactNode } from 'react';
import { CopyQuestion } from '@/app/files/components/copy-question';
import { DeleteQuestion } from '@/app/files/components/delete-question';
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
    /** Copying, renaming or deleting can change a key that Keys lists. */
    refreshKeys: () => void;
    navigation?: ReactNode;
    forwards?: ReactNode;
}

export function Files({ report, mappings, workspace, refreshKeys, navigation, forwards }: Props) {
    const { t } = useLocalize();
    const files = useFiles(report, refreshKeys);
    const { left, right, copy, remove, question, deletion, working } = files;
    const shared = { report, mappings, workspace, copy, remove, busy: working };

    return (
        <section className="files" aria-label={t('files.title')}>
            <SectionHeader
                navigation={navigation}
                shared={forwards}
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
            {question && <CopyQuestion {...question} answer={files.answer} close={files.cancel} />}
            {deletion && <DeleteQuestion {...deletion} confirm={files.confirm} close={files.cancel} />}
        </section>
    );
}
