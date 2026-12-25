import type { ComponentProps } from 'react';
import { baseName, folderName } from '@/core/path';
import './style.scss';

interface Props extends Omit<ComponentProps<'span'>, 'children' | 'className'> {
    path: string;
}

export function PathName({ path, ...props }: Props) {
    const folder = folderName(path);

    return (
        <span {...props} className="path-name">
            <code>{baseName(path)}</code>
            {folder && <small>{folder}</small>}
        </span>
    );
}
