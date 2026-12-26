import { FileText } from 'lucide-react';
import type { HostPreview, ReviewMode } from '@/app/hosts/types';
import { Callout } from '@/components/ui/callout/callout';
import { useLocalize } from '@/core/providers';

interface Props {
    preview: HostPreview;
    mode: ReviewMode;
    /** The changes remove several hosts. */
    many?: boolean;
}

export function Changes({ preview, mode, many }: Props) {
    const { t } = useLocalize();

    return (
        <>
            <p className="location">
                <FileText aria-hidden="true" />
                {t(many ? 'editor.deleteMany' : `editor.locations.${mode}`)}
                <code dir="ltr">{many ? preview.file : `${preview.file}:${preview.line}`}</code>
            </p>
            {preview.removesFile && <Callout>{t('editor.restoreRemoves')}</Callout>}
            {preview.changed && <Callout>{t('editor.restoreLater')}</Callout>}
            {preview.earlier.length > 0 && (
                <Callout>
                    <p>{t('editor.earlier')}</p>
                    <ul>
                        {preview.earlier.map((location, index) => (
                            <li key={index}>
                                <code dir="ltr">{location}</code>
                            </li>
                        ))}
                    </ul>
                </Callout>
            )}
            <div className="diff" dir="ltr">
                {preview.diff.map(({ kind, line, text }, index) => (
                    <div key={index} className={kind}>
                        <span>{line}</span>
                        <span role="img" aria-label={t(kind === 'add' ? 'editor.added' : 'editor.removed')}>
                            {kind === 'add' ? '+' : '−'}
                        </span>
                        <code>{text}</code>
                    </div>
                ))}
            </div>
        </>
    );
}
