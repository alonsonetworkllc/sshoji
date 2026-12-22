import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import type { KeyboardEvent, ReactNode } from 'react';
import { FormActions } from '@/components/ui/field/actions';
import { SearchField } from '@/components/ui/field/search';
import { useLocalize } from '@/core/providers';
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
    const { t } = useLocalize();

    function navigate(event: KeyboardEvent<HTMLDivElement>) {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

        const choices = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('.choices button:enabled'));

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
                className="picker-dialog action-dialog"
                inline={!('showPopover' in HTMLElement.prototype)}
                initialFocus="input"
            >
                <header>
                    <DialogTitle>{title}</DialogTitle>
                    {subtitle && <code>{subtitle}</code>}
                </header>
                <div className="picker-body" onKeyDown={navigate}>
                    <SearchField label={searchLabel} clear={t('hosts.clear')} value={query} onChange={onQueryChange} />
                    <div className="choices">{children}</div>
                </div>
                <FormActions>{actions}</FormActions>
            </DialogContent>
        </Dialog>
    );
}
