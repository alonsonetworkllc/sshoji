import { useLocalize } from '@/core/providers';
import { DropTarget } from './components/drop-target';
import { Result } from './components/result';
import type { ImportTray } from './use-imports';
import './style.scss';

export function ImportResults({ imports }: { imports: ImportTray }) {
    const { t } = useLocalize();
    const { rows, dismiss, refreshKeys, dragging, listenerFailed, pickerFailed } = imports;

    return (
        <>
            <section className="imports" aria-label={t('keys.results')} aria-live="polite">
                {listenerFailed && <p>{t('keys.listenFailed')}</p>}
                {pickerFailed && <p>{t('keys.importFailed')}</p>}
                {rows.map(({ key, result }) => (
                    <Result key={key} initial={result} refreshKeys={refreshKeys} dismiss={() => dismiss(key)} />
                ))}
            </section>
            <DropTarget visible={dragging} />
        </>
    );
}
