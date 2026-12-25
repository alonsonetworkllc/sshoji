import { useEffect, useState } from 'react';
import { attempt } from '@logosdx/utils';
import { Check, Copy, TriangleAlert } from 'lucide-react';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';

const FEEDBACK_MS = 1500;
const icons = { copy: Copy, copied: Check, copyFailed: TriangleAlert };

export function CopyButton({ value, name }: { value: string; name: string }) {
    const { t } = useLocalize();
    const [status, setStatus] = useState<keyof typeof icons>('copy');
    const Icon = icons[status];

    useEffect(() => {
        if (status === 'copy') return;

        const timer = setTimeout(() => setStatus('copy'), FEEDBACK_MS);

        return () => clearTimeout(timer);
    }, [status]);

    async function copy() {
        const [, error] = await attempt(async () => navigator.clipboard.writeText(value));

        setStatus(error ? 'copyFailed' : 'copied');
    }

    return (
        <IconButton label={t(`app.${status}`, { name })} onClick={() => void copy()}>
            <Icon aria-hidden="true" />
        </IconButton>
    );
}
