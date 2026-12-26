import * as m from 'motion/react-m';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { FormActions } from '@/components/ui/field/actions';
import { SearchField } from '@/components/ui/field/search';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { PickerChoice, type PickerItem } from './choice';
import './style.scss';

export interface PickerProps<T extends PickerItem> {
    title: string;
    subtitle?: string;
    searchLabel: string;
    empty: string;
    items: T[];
    /** Ids chosen so far. Leave out when one click picks an item. */
    selected?: string[];
    onSelect: (id: string) => void;
    close: () => void;
    action?: ReactNode;
    error?: string;
    /** Arranges the matching items. They are listed in order without it. */
    children?: (visible: T[], choice: (item: T) => ReactNode) => ReactNode;
}

export function PickerDialog<T extends PickerItem>({
    title,
    subtitle,
    searchLabel,
    empty,
    items,
    selected,
    onSelect,
    close,
    action,
    error,
    children = (visible, choice) => visible.map(choice),
}: PickerProps<T>) {
    const { t } = useLocalize();
    const [query, setQuery] = useState('');
    const search = query.trim().toLocaleLowerCase();

    const visible = items.filter(({ label, detail = '' }) => `${label} ${detail}`.toLocaleLowerCase().includes(search));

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
        <ActionDialog className="picker-dialog" title={title} subtitle={subtitle} close={close} initialFocus="input">
            <div className="picker-body" onKeyDown={navigate}>
                <SearchField label={searchLabel} value={query} onChange={setQuery} />
                <div className="choices">
                    {!visible.length && <p>{empty}</p>}
                    {children(visible, (item) => (
                        <PickerChoice
                            key={item.id}
                            item={item}
                            checked={selected?.includes(item.id)}
                            onSelect={onSelect}
                        />
                    ))}
                </div>
            </div>
            {error && <p role="alert">{error}</p>}
            <FormActions>
                {selected && (
                    <small role="status">
                        {t('app.selected')}: {selected.length}
                    </small>
                )}
                <m.button type="button" onClick={close} {...press}>
                    {t('app.cancel')}
                </m.button>
                {action}
            </FormActions>
        </ActionDialog>
    );
}
