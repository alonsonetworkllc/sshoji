import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import * as m from 'motion/react-m';
import { identityLimit } from '@/app/hosts/edit/schema';
import type { HostBlock, HostDraft } from '@/app/hosts/types';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';
import { useTypedAppFormContext } from '@/core/form';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { PathName } from '@/components/ui/path/path-name';
import { Hint } from '@/components/ui/tooltip/hint';

interface Props {
    defaults: HostDraft;
    block?: HostBlock;
    mappings?: MappedKey[];
}

export function Identities({ defaults, block, mappings }: Props) {
    const { t } = useLocalize();
    const form = useTypedAppFormContext({ defaultValues: defaults });

    const inherited = mappings?.filter(
        ({ link }) => link.origin !== 'explicit' && !defaults.identities.includes(link.declared),
    );

    return (
        <form.Field name="identities" mode="array">
            {(list) => (
                <section className="identities">
                    <header className="section-heading">
                        {block ? <h3>{t('hosts.identity')}</h3> : <h2>{t('hosts.identity')}</h2>}
                        <m.button
                            type="button"
                            disabled={list.state.value.length >= identityLimit}
                            onClick={() => list.pushValue('')}
                            {...press}
                        >
                            <Plus aria-hidden="true" />
                            {t('editor.addIdentity')}
                        </m.button>
                    </header>
                    {!block && <p>{t('editor.identitiesHelp')}</p>}
                    {list.state.value.map((_, index) => (
                        <div key={index} className={block ? 'path' : undefined}>
                            <form.AppField name={`identities[${index}]`}>
                                {(field) => {
                                    const match = mappings?.find(({ link }) => link.declared === field.state.value);

                                    return (
                                        <>
                                            <field.TextField
                                                label={t('editor.identity', { number: index + 1 })}
                                                required
                                            />
                                            {match && (
                                                <small>
                                                    {t(`keys.${match.link.origin}`)} · {t(`keys.${match.key.status}`)}
                                                </small>
                                            )}
                                        </>
                                    );
                                }}
                            </form.AppField>
                            <Hint text={t('editor.moveUp', { number: index + 1 })}>
                                <m.button
                                    type="button"
                                    aria-label={t('editor.moveUp', { number: index + 1 })}
                                    disabled={index === 0}
                                    onClick={() => list.swapValues(index, index - 1)}
                                    {...press}
                                >
                                    <ArrowUp aria-hidden="true" />
                                </m.button>
                            </Hint>
                            <Hint text={t('editor.moveDown', { number: index + 1 })}>
                                <m.button
                                    type="button"
                                    aria-label={t('editor.moveDown', { number: index + 1 })}
                                    disabled={index === list.state.value.length - 1}
                                    onClick={() => list.swapValues(index, index + 1)}
                                    {...press}
                                >
                                    <ArrowDown aria-hidden="true" />
                                </m.button>
                            </Hint>
                            <Hint text={t('editor.removeIdentity', { number: index + 1 })}>
                                <m.button
                                    type="button"
                                    aria-label={t('editor.removeIdentity', { number: index + 1 })}
                                    onClick={() => list.removeValue(index)}
                                    {...press}
                                >
                                    <Trash2 aria-hidden="true" />
                                </m.button>
                            </Hint>
                        </div>
                    ))}
                    {inherited?.map(({ key, link }, index) => (
                        <div className="path" key={`inherited-${index}`}>
                            <PathName path={key.path} />
                            <small>
                                {block && block.aliases.length > 1 && `${link.alias} · `}
                                {t(`keys.${link.origin}`)} · {t(`keys.${key.status}`)}
                            </small>
                        </div>
                    ))}
                </section>
            )}
        </form.Field>
    );
}
