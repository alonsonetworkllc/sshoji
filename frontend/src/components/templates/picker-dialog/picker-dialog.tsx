import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import type { KeyboardEvent, ReactNode } from 'react';
import './style.scss';

interface Props {
    title: string;
    subtitle?: string;
    searchLabel: string;
    query: string;
    onQueryChange: (query: string) => void;
    close: () => void;
    children: ReactNode;
    actions: ReactNode;
}

export function PickerDialog({ title, subtitle, searchLabel, query, onQueryChange, close, children, actions }: Props) {
    function navigate(event: KeyboardEvent<HTMLDivElement>) {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

        const choices = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
                '.choices button:not(:disabled), .choices input:not(:disabled)',
            ),
        );

        const current = choices.findIndex((choice) => choice === document.activeElement);
        const next = current === -1 ? 0 : current + (event.key === 'ArrowDown' ? 1 : -1);
        const choice = choices[next];

        if (!choice) return;

        event.preventDefault();
        choice.focus();
    }

    return (
        <Dialog
            open
            container={document.body}
            onOpenChange={(open) => {
                if (!open) close();
            }}
        >
            <DialogBackdrop className="picker-shade" />
            <DialogContent
                className="picker-dialog"
                inline={!('showPopover' in HTMLElement.prototype)}
                initialFocus="input"
            >
                <header>
                    <DialogTitle>{title}</DialogTitle>
                    {subtitle && <code>{subtitle}</code>}
                </header>
                <div className="picker-body" onKeyDown={navigate}>
                    <input
                        type="search"
                        aria-label={searchLabel}
                        placeholder={searchLabel}
                        value={query}
                        onChange={(event) => onQueryChange(event.currentTarget.value)}
                    />
                    <div className="choices">{children}</div>
                </div>
                <div className="actions">{actions}</div>
            </DialogContent>
        </Dialog>
    );
}
