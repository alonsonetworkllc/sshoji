import type { ReactNode } from 'react';
import './actions.scss';

interface Props {
    children: ReactNode;
}

export function FormActions({ children }: Props) {
    return <footer className="form-actions">{children}</footer>;
}
