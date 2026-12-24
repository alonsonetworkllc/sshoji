import { useState } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, CircleMinus, KeyRound, Plus } from 'lucide-react';
import * as m from 'motion/react-m';
import type { Inventory } from '@/app/keys/types';
import { literalIdentity } from '@/app/keys/rules';
import type { HostDraft } from '@/app/hosts/types';
import type { OrganizationIndex } from '@/app/hosts/list/use-organization';
import { GroupedChoices } from '@/app/workspace/groups/choices';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';
import { identityLimit } from '@/app/hosts/edit/schema';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
import { PathName } from '@/components/ui/path/path-name';
import { Hint } from '@/components/ui/tooltip/hint';
import { useTypedAppFormContext } from '@/core/form';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface Props {
    defaults: HostDraft;
    inventory?: Inventory;
    mappings?: MappedKey[];
    organization?: OrganizationIndex;
    onOpenKey?: (path: string) => void;
}

export function IdentityPicker({ defaults, inventory, mappings, organization, onOpenKey }: Props) {
    const { t } = useLocalize();
    const form = useTypedAppFormContext({ defaultValues: defaults });
    const [selecting, setSelecting] = useState<{ index: number; original: string | null } | null>(null);
    const [query, setQuery] = useState('');

    function identity(path: string) {
        const mapped = mappings?.find(({ link }) => link.origin === 'explicit' && link.declared === path);
        const entry = mapped?.key ?? inventory?.keys.find((key) => key.path === path && key.status !== 'unresolved');

        if (!onOpenKey || !entry || entry.status === 'unresolved') return <PathName path={path} />;

        return (
            <m.button type="button" aria-label={entry.path} onClick={() => onOpenKey(entry.path)} {...press}>
                <PathName path={path} />
            </m.button>
        );
    }

    return (
        <form.Field name="identities" mode="array">
            {(list) => {
                const candidates =
                    inventory?.keys.filter(
                        (key) =>
                            (key.status === 'available' || key.status === 'locked') &&
                            (key.kind === 'private' || key.kind === 'public') &&
                            key.path.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) &&
                            literalIdentity(key.path) &&
                            !list.state.value.some((path, index) => path === key.path && index !== selecting?.index),
                    ) ?? [];

                return (
                    <section className="identities">
                        <header className="section-heading">
                            <h3>{t('hosts.identity')}</h3>
                            <Hint text={t('editor.addIdentity')}>
                                <m.button
                                    type="button"
                                    aria-label={t('editor.addIdentity')}
                                    disabled={!inventory || list.state.value.length >= identityLimit}
                                    onClick={() => {
                                        setQuery('');
                                        setSelecting({ index: list.state.value.length, original: null });
                                    }}
                                    {...press}
                                >
                                    <Plus aria-hidden="true" />
                                </m.button>
                            </Hint>
                        </header>
                        {list.state.value.map((path, index) => (
                            <div className="path" key={index}>
                                {identity(path)}
                                <div className="identity-actions">
                                    <Hint text={t('editor.replaceIdentity', { number: index + 1 })}>
                                        <m.button
                                            type="button"
                                            aria-label={t('editor.swapIdentity')}
                                            disabled={!inventory}
                                            onClick={() => {
                                                setQuery('');
                                                setSelecting({ index, original: path });
                                            }}
                                            {...press}
                                        >
                                            <ArrowLeftRight aria-hidden="true" />
                                        </m.button>
                                    </Hint>
                                    <Hint text={t('editor.moveUp', { number: index + 1 })}>
                                        <m.button
                                            type="button"
                                            aria-label={t('editor.moveUp', { number: index + 1 })}
                                            disabled={selecting !== null || index === 0}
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
                                            disabled={selecting !== null || index === list.state.value.length - 1}
                                            onClick={() => list.swapValues(index, index + 1)}
                                            {...press}
                                        >
                                            <ArrowDown aria-hidden="true" />
                                        </m.button>
                                    </Hint>
                                    <Hint text={t('editor.detachIdentity', { number: index + 1 })}>
                                        <m.button
                                            type="button"
                                            aria-label={t('editor.removeIdentity', { number: index + 1 })}
                                            disabled={selecting !== null}
                                            onClick={() => list.removeValue(index)}
                                            {...press}
                                        >
                                            <CircleMinus aria-hidden="true" />
                                        </m.button>
                                    </Hint>
                                </div>
                            </div>
                        ))}
                        {mappings
                            ?.filter(
                                ({ link }) =>
                                    link.origin !== 'explicit' && !defaults.identities.includes(link.declared),
                            )
                            .map(({ key, link }, index) => (
                                <div className="path" key={`inherited-${index}`}>
                                    {onOpenKey ? (
                                        <m.button
                                            type="button"
                                            aria-label={key.path}
                                            onClick={() => onOpenKey(key.path)}
                                            {...press}
                                        >
                                            <PathName path={key.path} />
                                        </m.button>
                                    ) : (
                                        <PathName path={key.path} />
                                    )}
                                    <small>
                                        {t(`keys.${link.origin}`)} · {t(`keys.${key.status}`)}
                                    </small>
                                </div>
                            ))}
                        {selecting !== null && (
                            <PickerDialog
                                title={
                                    selecting.original === null
                                        ? t('editor.addIdentity')
                                        : t('editor.replaceIdentityTitle', { number: selecting.index + 1 })
                                }
                                searchLabel={t('editor.searchKeys')}
                                query={query}
                                onQueryChange={setQuery}
                                close={() => setSelecting(null)}
                                actions={
                                    <button type="button" onClick={() => setSelecting(null)}>
                                        {t('editor.cancel')}
                                    </button>
                                }
                            >
                                <GroupedChoices
                                    items={candidates}
                                    groups={[...(organization?.groups.values() ?? [])].filter(
                                        (group) => group.keys !== false,
                                    )}
                                    belongs={(key, group) => !!organization?.keys.get(key.path)?.includes(group)}
                                >
                                    {(key) => (
                                        <m.button
                                            className="choice"
                                            type="button"
                                            key={key.path}
                                            onClick={() => {
                                                if (
                                                    selecting.original === null &&
                                                    selecting.index === list.state.value.length
                                                ) {
                                                    list.pushValue(key.path);
                                                } else if (
                                                    selecting.original !== null &&
                                                    list.state.value[selecting.index] === selecting.original
                                                ) {
                                                    list.replaceValue(selecting.index, key.path);
                                                }

                                                setSelecting(null);
                                            }}
                                            {...press}
                                        >
                                            <span className="glyph" aria-hidden="true">
                                                <KeyRound />
                                            </span>
                                            <span>
                                                {key.path.split('/').filter(Boolean).at(-1) || key.path}{' '}
                                                <small>{key.path}</small>
                                            </span>
                                        </m.button>
                                    )}
                                </GroupedChoices>
                                {!candidates.length && <p>{t('editor.noKeys')}</p>}
                            </PickerDialog>
                        )}
                    </section>
                );
            }}
        </form.Field>
    );
}
