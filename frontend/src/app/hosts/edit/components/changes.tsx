import { FileText } from 'lucide-react';
import type { HostPreview } from '@/app/hosts/types';
import { Callout } from '@/components/ui/callout/callout';
import { useLocalize } from '@/core/providers';

export function Changes({ preview, deleting }: { preview: HostPreview; deleting?: boolean }) {
    const { t } = useLocalize();

    return (
        <>
            <p className="location">
                <FileText aria-hidden="true" />
                {t(deleting ? 'editor.deletion' : 'editor.location')}
                <code dir="ltr">
                    {preview.file}:{preview.line}
                </code>
            </p>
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
