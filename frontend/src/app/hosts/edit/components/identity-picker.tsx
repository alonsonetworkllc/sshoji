import { attempt } from '@logosdx/utils';
import { ArrowLeftRight, Plus } from 'lucide-react';
import * as m from 'motion/react-m';
import { useState } from 'react';
import { identityLimit } from '@/app/hosts/edit/schema';
import type { OrganizationIndex } from '@/app/hosts/list/use-organization';
import { inheritedKeys } from '@/app/hosts/rules';
import type { HostDraft } from '@/app/hosts/types';
import { chooseIdentity } from '@/app/keys/api';
import { KeyLink } from '@/app/keys/components/key-link';
import { MappingStatus } from '@/app/keys/components/mapping-status';
import { keyGlyph, literalIdentity } from '@/app/keys/rules';
import type { Inventory } from '@/app/keys/types';
import { GroupedPicker } from '@/app/workspace/groups/grouped-picker';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';
import { groupsFor } from '@/app/workspace/rules';
import { IconButton } from '@/components/ui/button/icon-button';
import { useTypedAppFormContext } from '@/core/form';
import { press } from '@/core/motion';
import { baseName } from '@/core/path';
import { useLocalize } from '@/core/providers';
import { IdentityActions } from './identity-actions';

const fileErrors = ['unsafe', 'notKey', 'unreadable', 'path', 'used'] as const;

type FileError = (typeof fileErrors)[number] | 'failed';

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
    const [fileError, setFileError] = useState<FileError>();

    function select(index: number, original: string | null) {
        setFileError(undefined);
        setSelecting({ index, original });
    }

    function identity(path: string) {
        const mapped = mappings?.find(({ link }) => link.origin === 'explicit' && link.declared === path);
        const entry = mapped?.key ?? inventory?.keys.find((key) => key.path === path && key.status !== 'unresolved');
        const known = entry && entry.status !== 'unresolved';

        return <KeyLink path={path} target={entry?.path} open={known ? onOpenKey : undefined} />;
    }

    function candidates(used: string[]) {
        const keys = inventory?.keys.filter(
            ({ path, kind, status }) =>
                (status === 'available' || status === 'locked') &&
                (kind === 'private' || kind === 'public') &&
                literalIdentity(path) &&
                !used.some((other, index) => other === path && index !== selecting?.index),
        );

        return (keys ?? []).map(({ path, kind }) => {
            const Glyph = keyGlyph(kind);

            return {
                id: path,
                label: baseName(path),
                detail: path,
                icon: <Glyph />,
                groups: organization?.keys.get(path) ?? [],
            };
        });
    }

    return (
        <form.Field name="identities" mode="array">
            {(list) => {
                const paths = list.state.value;

                function choose(path: string) {
                    if (!selecting) return;

                    const { index, original } = selecting;

                    if (original === null && index === paths.length) list.pushValue(path);

                    if (original !== null && paths[index] === original) list.replaceValue(index, path);

                    setSelecting(null);
                }

                async function chooseFile() {
                    setFileError(undefined);

                    const [path, error] = await attempt(() => chooseIdentity());

                    if (error) setFileError(fileErrors.find((name) => String(error) === name) ?? 'failed');
                    else if (path && paths.some((other, index) => other === path && index !== selecting?.index))
                        setFileError('used');
                    else if (path) choose(path);
                }

                return (
                    <section className="identities">
                        <header className="section-heading">
                            <h3>{t('hosts.identity')}</h3>
                            <IconButton
                                className="accent"
                                label={t('editor.addIdentity')}
                                disabled={!inventory || paths.length >= identityLimit}
                                onClick={() => select(paths.length, null)}
                            >
                                <Plus aria-hidden="true" />
                            </IconButton>
                        </header>
                        {paths.map((path, index) => (
                            <div className="path" key={index}>
                                {identity(path)}
                                <IdentityActions
                                    index={index}
                                    count={paths.length}
                                    disabled={selecting !== null}
                                    move={list.swapValues}
                                    remove={list.removeValue}
                                >
                                    <IconButton
                                        label={t('editor.swapIdentity')}
                                        hint={t('editor.replaceIdentity', { number: index + 1 })}
                                        disabled={!inventory}
                                        onClick={() => select(index, path)}
                                    >
                                        <ArrowLeftRight aria-hidden="true" />
                                    </IconButton>
                                </IdentityActions>
                            </div>
                        ))}
                        {inheritedKeys(mappings, defaults.identities).map((mapping, index) => (
                            <div className="path" key={`inherited-${index}`}>
                                <KeyLink path={mapping.key.path} open={onOpenKey} />
                                <MappingStatus mapping={mapping} />
                            </div>
                        ))}
                        {selecting && (
                            <GroupedPicker
                                title={
                                    selecting.original === null
                                        ? t('editor.addIdentity')
                                        : t('editor.replaceIdentityTitle', { number: selecting.index + 1 })
                                }
                                searchLabel={t('editor.searchKeys')}
                                empty={t('editor.noKeys')}
                                items={candidates(paths)}
                                groups={groupsFor('key', [...(organization?.groups.values() ?? [])])}
                                onSelect={choose}
                                close={() => setSelecting(null)}
                                error={fileError && t(`editor.fileErrors.${fileError}`)}
                                action={
                                    <m.button type="button" onClick={() => void chooseFile()} {...press}>
                                        {t('editor.chooseFile')}
                                    </m.button>
                                }
                            />
                        )}
                    </section>
                );
            }}
        </form.Field>
    );
}
