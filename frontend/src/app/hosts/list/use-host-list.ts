import { useEffect, useState } from 'react';
import { readHosts, type ReadFailure } from '@/app/hosts/api';
import { useForwards } from '@/app/connections/forwards/use-forwards';
import { useConfigPolling } from '@/app/hosts/list/use-config-polling';
import { useConnect } from '@/app/hosts/list/use-connect';
import { useOrganization } from '@/app/hosts/list/use-organization';
import type { EditorSession, HostReport, SaveResult } from '@/app/hosts/types';
import { blockIds } from '@/app/hosts/rules';
import { deletionSession, editorSession } from '@/app/hosts/list/session';
import { useSettings } from '@/app/workspace/settings/use-settings';

const NOTICE_MS = 8000;

interface SavedNotice {
    backup: string | null;
    version: number;
    restored: boolean;
}

export function useHostList(paused = false, group = '') {
    const [result, setResult] = useState<HostReport | ReadFailure>();
    const [loading, setLoading] = useState(true);
    const [session, setSession] = useState<EditorSession>();
    const [notice, setNotice] = useState<SavedNotice>();
    const [browsing, setBrowsing] = useState(false);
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
        // Cancelling the review of the next file must still offer to undo the last one.
        if (!notice || session?.delete) return;

        const timer = setTimeout(() => setNotice(undefined), session ? 0 : NOTICE_MS);

        return () => clearTimeout(timer);
    }, [notice, session]);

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

        setNotice(undefined);
        setSession(editorSession(report));
    }

    function reviewDeletion(rows: number[]) {
        if (!report || loading || session) return;

        const ids = [...blockIds(report.blocks).values()];

        setNotice(undefined);
        setSession(
            deletionSession(
                report,
                ids.filter((_, row) => rows.includes(row)),
            ),
        );
    }

    function restore(version: number) {
        if (!report || loading || session) return;

        setSession({ ...editorSession(report), restore: version });
    }

    function saved({ report, backup, version, workspacePending }: SaveResult) {
        setPending(workspacePending);
        setResult(report);
        setNotice({ backup, version, restored: !!session?.restore });
        setBrowsing(false);
        setSession(session?.deleteNext && deletionSession(report, session.deleteNext));
    }

    function reload() {
        setPending(false);
        setNotice(undefined);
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
        restore,
        browsing,
        setBrowsing,
        notice: session ? undefined : notice,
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
