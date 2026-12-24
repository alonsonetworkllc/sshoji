import * as m from 'motion/react-m';
import { CopyButton } from '@/components/ui/copy/copy-button';
import { press } from '@/core/motion';
import type { useEditHost } from '@/app/hosts/edit/use-edit-host';
import { IdentityPicker } from '@/app/hosts/edit/components/identity-picker';
import type { Inventory } from '@/app/keys/types';
import { useLocalize } from '@/core/providers';
import { InspectorOptions } from './inspector-options';
import type { HostBlock } from '@/app/hosts/types';
import type { HostRow } from './scope';
import type { OrganizationIndex } from '../use-organization';

interface Props extends Pick<HostRow, 'identities'> {
    block?: HostBlock;
    editor: ReturnType<typeof useEditHost>;
    inventory?: Inventory;
    organization?: OrganizationIndex;
    onOpenKey?: (path: string) => void;
}

export function InspectorFields({ editor, block, identities, inventory, organization, onOpenKey }: Props) {
    const { t } = useLocalize();
    const { form, error, impact, dialog, defaults, source, multiple } = editor;
    const empty = t('hosts.undeclared');

    return (
        <>
            {error && dialog === null && (
                <p role="alert" ref={editor.notice}>
                    {t(`editor.errors.${error}`)}
                    {editor.retryRead && (
                        <m.button type="button" onClick={editor.inspect} {...press}>
                            {t('editor.retry')}
                        </m.button>
                    )}
                </p>
            )}
            {editor.additional.lost.length > 0 && (
                <p role="alert">{t('editor.lost', { names: editor.additional.lost.join(', ') })}</p>
            )}
            {impact && <p>{t(impact)}</p>}
            {multiple && <p>{t('editor.header')}</p>}
            {source && source.line !== block?.line && (
                <p>
                    {source.file}:{source.line}
                </p>
            )}
            <h3>{t('hosts.connection')}</h3>
            <div className="card settings">
                <form.AppField name="destination">
                    {(field) => (
                        <div className="directive">
                            <field.TextField
                                label={t('hosts.destination')}
                                placeholder={empty}
                                required={editor.requireDestination}
                            />
                            {field.state.value && (
                                <CopyButton value={field.state.value} name={t('hosts.destination')} />
                            )}
                        </div>
                    )}
                </form.AppField>
                <form.AppField name="user">
                    {(field) => (
                        <div className="directive">
                            <field.TextField label={t('hosts.user')} placeholder={empty} />
                            {field.state.value && <CopyButton value={field.state.value} name={t('hosts.user')} />}
                        </div>
                    )}
                </form.AppField>
                <form.AppField name="port">
                    {(field) => (
                        <div className="directive">
                            <field.TextField
                                label={t('hosts.port')}
                                placeholder={empty}
                                type={/^\d*$/.test(defaults.port) ? 'number' : 'text'}
                                inputMode="numeric"
                            />
                            {field.state.value && <CopyButton value={field.state.value} name={t('hosts.port')} />}
                        </div>
                    )}
                </form.AppField>
            </div>
            <InspectorOptions editor={editor} block={block} />
            <IdentityPicker
                defaults={defaults}
                mappings={identities}
                inventory={inventory}
                organization={organization}
                onOpenKey={onOpenKey}
            />
        </>
    );
}
