import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import type { useEditHost } from '@/app/hosts/edit/use-edit-host';
import { Identities } from '@/app/hosts/edit/components/identities';
import { useLocalize } from '@/core/providers';
import { InspectorOptions } from './inspector-options';
import type { HostRow } from './scope';

interface Props extends Pick<HostRow, 'block' | 'identities'> {
    editor: ReturnType<typeof useEditHost>;
}

export function InspectorFields({ editor, block, identities }: Props) {
    const { t } = useLocalize();
    const { form, error, impact, dialog, defaults, source, multiple } = editor;
    const empty = t('hosts.undeclared');

    return (
        <>
            {error && dialog === null && (
                <p role="alert">
                    {t(`editor.errors.${error}`)}
                    {editor.retryRead && (
                        <m.button type="button" onClick={editor.inspect} {...press}>
                            {t('editor.retry')}
                        </m.button>
                    )}
                </p>
            )}
            {impact && <p>{t(impact)}</p>}
            {multiple && <p>{t('editor.header')}</p>}
            {source && source.line !== block.line && (
                <p>
                    {source.file}:{source.line}
                </p>
            )}
            <h3>{t('hosts.connection')}</h3>
            <div className="card settings">
                <form.AppField name="destination">
                    {(field) => <field.TextField label={t('hosts.destination')} placeholder={empty} />}
                </form.AppField>
                <form.AppField name="user">
                    {(field) => <field.TextField label={t('hosts.user')} placeholder={empty} />}
                </form.AppField>
                <form.AppField name="port">
                    {(field) => (
                        <field.TextField
                            label={t('hosts.port')}
                            placeholder={empty}
                            type={/^\d*$/.test(defaults.port) ? 'number' : 'text'}
                            inputMode="numeric"
                        />
                    )}
                </form.AppField>
            </div>
            <InspectorOptions editor={editor} block={block} />
            <Identities defaults={defaults} block={block} mappings={identities} />
        </>
    );
}
