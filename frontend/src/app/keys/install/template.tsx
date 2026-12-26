import { useState } from 'react';
import type { HostReport } from '@/app/hosts/types';
import type { KeyEntry } from '@/app/keys/types';
import type { Workspace } from '@/app/workspace/types';
import { HostChoice } from './components/host-choice';
import { Installation } from './components/installation';
import { KeyChoice } from './components/key-choice';
import './style.scss';

interface Props {
    report: HostReport;
    keys: KeyEntry[];
    workspace: Workspace | null | undefined;
    /** The key to install. Leave out to choose one. */
    path?: string;
    /** The host to install it on. Leave out to choose one. */
    row?: number;
    close: () => void;
}

export function InstallKey({ report: latest, keys, workspace, path: startPath, row: startRow, close }: Props) {
    // Rows belong to one revision, so a reload must not move the choice to another host.
    const [report] = useState(latest);
    const [path, setPath] = useState(startPath);
    const [row, setRow] = useState(startRow);

    if (row === undefined)
        return <HostChoice path={path ?? ''} report={report} workspace={workspace} close={close} choose={setRow} />;

    const [host] = report.blocks[row].aliases;

    if (path === undefined)
        return <KeyChoice host={host} keys={keys} workspace={workspace} close={close} choose={setPath} />;

    const identities = keys.flatMap(({ links }) =>
        links.filter((link) => link.row === row).map(({ declared }) => declared),
    );

    return (
        <Installation
            target={{ revision: report.revision, row, path }}
            host={host}
            identities={[...new Set(identities)]}
            close={close}
        />
    );
}
