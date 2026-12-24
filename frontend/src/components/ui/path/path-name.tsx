import type { ComponentProps } from 'react';
import './style.scss';

interface Props extends Omit<ComponentProps<'span'>, 'children' | 'className'> {
    path: string;
}

export function PathName({ path, ...props }: Props) {
    const slash = path.lastIndexOf('/');
    const folder = path.slice(0, slash) || '/';

    return (
        <span title={path} {...props} className="path-name">
            <code>{path.slice(slash + 1)}</code>
            {slash >= 0 && <small>{folder}</small>}
        </span>
    );
}
