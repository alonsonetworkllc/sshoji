import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import './style.scss';

interface Props {
    error?: boolean;
    children: ReactNode;
}

export function Callout({ error, children }: Props) {
    return (
        <aside className="callout" role={error ? 'alert' : undefined}>
            <TriangleAlert aria-hidden="true" />
            <div>{children}</div>
        </aside>
    );
}
