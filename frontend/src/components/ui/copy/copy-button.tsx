import { useEffect, useState } from 'react';
import { attempt } from '@logosdx/utils';
import { Check, Copy, TriangleAlert } from 'lucide-react';
import * as m from 'motion/react-m';
import { Hint } from '@/components/ui/tooltip/hint';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './style.scss';

const FEEDBACK_MS = 1500;
const icons = { copy: Copy, copied: Check, copyFailed: TriangleAlert };

export function CopyButton({ value, name }: { value: string; name: string }) {
    const { t } = useLocalize();
    const [status, setStatus] = useState<keyof typeof icons>('copy');
    const Icon = icons[status];
    const label = t(`app.${status}`, { name });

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
        <Hint text={label}>
            <m.button type="button" className="copy" aria-label={label} onClick={() => void copy()} {...press}>
                <Icon aria-hidden="true" />
            </m.button>
        </Hint>
    );
}
