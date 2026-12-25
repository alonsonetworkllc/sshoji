import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { ToolbarButton } from '@/components/ui/button/toolbar-button';
import { useLocalize } from '@/core/providers';

interface Props {
    title: string;
    total?: number;
    /** Shown between the title and the actions. */
    note?: ReactNode;
    onReload: () => void;
    disabled: boolean;
    children?: ReactNode;
}

/** The bar above each sidebar section. It also moves the window. */
export function SectionHeader({ title, total, note, onReload, disabled, children }: Props) {
    const { t } = useLocalize();

    return (
        <header className="toolbar section-header" data-tauri-drag-region="">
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
                <ToolbarButton label={t('app.reload')} onClick={onReload} disabled={disabled}>
                    <RefreshCw aria-hidden="true" />
                </ToolbarButton>
                {children}
            </div>
        </header>
    );
}
