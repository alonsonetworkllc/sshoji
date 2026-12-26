import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';

interface Props {
    /** Shown before the title. */
    navigation?: ReactNode;
    title: string;
    total?: number;
    /** Shown between the title and the actions. */
    note?: ReactNode;
    /** Shown before the reload button. The same in every section. */
    shared?: ReactNode;
    onReload: () => void;
    disabled: boolean;
    children?: ReactNode;
}

/** The bar above each sidebar section. It also moves the window. */
export function SectionHeader({ navigation, title, total, note, shared, onReload, disabled, children }: Props) {
    const { t } = useLocalize();

    return (
        <header className="toolbar section-header" data-tauri-drag-region="">
            {navigation}
            <div className="section-title" data-tauri-drag-region="">
                <h1 data-tauri-drag-region="">{title}</h1>
                {total !== undefined && (
                    <small data-tauri-drag-region="">
                        {t('app.total')}: {total}
                    </small>
                )}
            </div>
            {note}
            <div className="actions">
                {shared}
                <IconButton
                    label={t('app.reload')}
                    hint={t('app.reloadHint')}
                    shortcut="reload"
                    onClick={onReload}
                    disabled={disabled}
                >
                    <RefreshCw aria-hidden="true" />
                </IconButton>
                {children}
            </div>
        </header>
    );
}
