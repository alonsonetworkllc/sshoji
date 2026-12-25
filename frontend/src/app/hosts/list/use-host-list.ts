import { useEffect, useState } from 'react';
import { readHosts, type ReadFailure } from '@/app/hosts/api';
import { useForwards } from '@/app/connections/forwards/use-forwards';
import { useConfigPolling } from '@/app/hosts/list/use-config-polling';
import { useConnect } from '@/app/hosts/list/use-connect';
import { useOrganization } from '@/app/hosts/list/use-organization';
import type { EditorSession, HostReport, SaveResult } from '@/app/hosts/types';
import { editorSession } from '@/app/hosts/list/session';
import { useSettings } from '@/app/workspace/settings/use-settings';

const NOTICE_MS = 8000;

export function useHostList(paused = false, group = '') {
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

    useEffect(() => {
        if (backup === undefined) return;

        const timer = setTimeout(() => setBackup(undefined), session ? 0 : NOTICE_MS);

        return () => clearTimeout(timer);
    }, [backup, session]);

    const report = typeof result === 'string' ? undefined : result;

    const organization = useOrganization(report, loading, group);
    const settings = useSettings();
    const forwards = useForwards();
    const { connect, failure: connectFailure } = useConnect(organization, settings.open);
    const idle = !paused && !loading && !session && !organization.editing && !organization.saving;

    useConfigPolling(result, idle, setResult);

    const [reset, setReset] = useState(0);

    function create() {
        if (!report || loading || report.createReason || session) return;

        setBackup(undefined);
        setSession(editorSession(report));
    }

    function reviewDeletion(row: number) {
        const block = report?.blocks[row];

        if (!report || !block || loading || session || block.readOnly) return;

        setBackup(undefined);
        setSession({ ...editorSession(report, block), delete: true });
    }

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
        report,
        loading,
        reload,
        session,
        reset,
        setSession,
        create,
        reviewDeletion,
        cancel: (refresh: boolean) => {
            setSession(undefined);
            setReset((value) => value + 1);

            if (refresh) reload();
        },
        saved,
        backup: session ? undefined : backup,
        canCreate: report?.createReason === null,
        createReason: report?.createReason,
        status: typeof result === 'string' ? result : displayStatus(result),
        pending,
        organization,
        settings,
        forwards,
        connect,
        connectFailure,
        diagnostics: report?.diagnostics ?? [],
    };
}

function displayStatus(report: HostReport | undefined): HostReport['status'] | 'loading' | 'noBlocks' {
    if (!report) return 'loading';

    if (report.status === 'ready' && !report.blocks.length) return 'noBlocks';

    return report.status;
}
