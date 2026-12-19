import { useEffect, useState } from 'react';
import { readHosts, type ReadFailure } from '@/app/hosts/api';
import type { HostReport } from '@/app/hosts/types';

export function useHostList() {
    const [result, setResult] = useState<HostReport | ReadFailure>();
    const [loading, setLoading] = useState(true);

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
    return {
        loading,
        reload: () => setLoading(true),
        status: typeof result === 'string' ? result : displayStatus(result),
        blocks: report?.blocks ?? [],
        diagnostics: report?.diagnostics ?? [],
    };
}

function displayStatus(report: HostReport | undefined): HostReport['status'] | 'loading' | 'noBlocks' {
    if (!report) return 'loading';
    if (report.status === 'ready' && !report.blocks.length) return 'noBlocks';
    return report.status;
}
