import { useCallback, useEffect, useState } from 'react';
import { readHosts, type ReadFailure } from '@/app/hosts/api';
import { useOrganization } from '@/app/hosts/list/use-organization';
import type { EditorSession, HostBlock, HostDraft, HostReport, SaveResult } from '@/app/hosts/types';

function draftFrom(block?: HostBlock): HostDraft {
    const draft: HostDraft = {
        alias: block?.aliases.join(' ') ?? '',
        destination: '',
        user: '',
        port: '',
        identities: [],
    };

    for (const { name, value } of block?.settings ?? []) {
        switch (name) {
            case 'HostName':
                draft.destination ||= value;
                break;
            case 'User':
                draft.user ||= value;
                break;
            case 'Port':
                draft.port ||= value;
                break;
            case 'IdentityFile':
                draft.identities.push(value);
                break;
        }
    }

    return draft;
}

export function useHostList() {
    const [result, setResult] = useState<HostReport | ReadFailure>();
    const [loading, setLoading] = useState(true);
    const [session, setSession] = useState<EditorSession>();
    const [backup, setBackup] = useState<string | null>();
    const [pending, setPending] = useState(false);

    useEffect(() => {
        if (!loading) return;

        let active = true;

        void readHosts().then((response) => {
            if (!active) return;

            setResult(response);
            setLoading(false);
        });

        return () => {
            active = false;
        };
    }, [loading]);

    const report = typeof result === 'string' ? undefined : result;

    const edit = useCallback(
        (block?: HostBlock) => {
            if (!report || loading || (block ? block.readOnly : report.createReason)) return;

            setBackup(undefined);

            const draft = draftFrom(block);

            const repeated =
                block &&
                report.blocks.some(
                    (item) => item !== block && item.file === block.file && item.aliases.join(' ') === draft.alias,
                );

            setSession({
                revision: report.revision,
                row: block ? report.blocks.indexOf(block) : null,
                source: block ? { file: block.file, line: block.line, repeated: !!repeated } : undefined,
                draft,
            });
        },
        [loading, report],
    );

    function saved({ report, backup, workspacePending }: SaveResult) {
        setPending(workspacePending);
        setResult(report);
        setBackup(backup);
        setSession(undefined);
    }

    function reload() {
        setPending(false);
        setBackup(undefined);
        setLoading(true);
    }

    return {
        loading,
        reload,
        session,
        edit,
        cancel: (refresh: boolean) => {
            setSession(undefined);

            if (refresh) {
                setResult(undefined);
                reload();
            }
        },
        saved,
        backup,
        canCreate: report?.createReason === null,
        createReason: report?.createReason,
        status: typeof result === 'string' ? result : displayStatus(result),
        pending,
        organization: useOrganization(report, loading),
        diagnostics: report?.diagnostics ?? [],
    };
}

function displayStatus(report: HostReport | undefined): HostReport['status'] | 'loading' | 'noBlocks' {
    if (!report) return 'loading';

    if (report.status === 'ready' && !report.blocks.length) return 'noBlocks';

    return report.status;
}
