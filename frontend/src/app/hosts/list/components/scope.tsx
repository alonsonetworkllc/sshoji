import { Server, Folder, StickyNote, Asterisk } from 'lucide-react';
import type { useEditHost } from '@/app/hosts/edit/use-edit-host';
import { EditorActions } from '@/app/hosts/edit/components/actions';
import { InspectorFields } from './inspector-fields';
import * as m from 'motion/react-m';
import { press } from '@/core/motion';
import type { HostBlock } from '@/app/hosts/types';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';
import { useLocalize } from '@/core/providers';
import type { OrganizationIndex } from '../use-organization';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import { Mappings } from './mappings';
import { Declarations } from './declarations';

export interface HostRow {
    id: string;
    name: string;
    aliases: string[];
    identities?: MappedKey[];
    block: HostBlock;
    organization: OrganizationIndex;
}

interface ScopeProps extends HostRow {
    editor?: ReturnType<typeof useEditHost>;
    loading: boolean;
}

export function Scope({ block, aliases, name, identities, editor, loading, organization }: ScopeProps) {
    const { t } = useLocalize();
    const icon = organization.aliases.get(aliases[0])?.icon;
    const pattern = aliases.some((alias) => /[*?]/.test(alias) || alias.startsWith('!'));
    const Glyph = pattern ? Asterisk : Server;

    return (
        <>
            <header className="subject">
                <span className="symbol">{icon ? <MachineIcon name={icon} /> : <Glyph aria-hidden="true" />}</span>
                <div className="title">
                    {editor && !editor.multiple ? (
                        <editor.form.AppField name="alias">
                            {(field) => <field.TextField label={t('editor.alias')} required />}
                        </editor.form.AppField>
                    ) : (
                        <h2>{editor?.defaults.alias ?? name}</h2>
                    )}
                    <small>
                        {pattern && `${t('hosts.rule')} · `}
                        {block.file}:{block.line}
                    </small>
                </div>
                {editor && <EditorActions editor={editor} inline />}
            </header>
            {block.conditions.length > 0 && (
                <p>
                    {t('hosts.conditions')}: {block.conditions.join(' / ')}
                </p>
            )}
            {block.readOnly && (
                <p>
                    <strong>{t('hosts.locked')}</strong> · {t(`hosts.reasons.${block.readOnly}`)}
                </p>
            )}
            {editor ? (
                <InspectorFields editor={editor} block={block} identities={identities} />
            ) : (
                <>
                    <h3>{t('hosts.connection')}</h3>
                    <div className="card">
                        <Declarations block={block} />
                    </div>
                    {block.directives && (
                        <>
                            <h3>{t('editor.additional')}</h3>
                            <div className="card">
                                {block.directives.map(({ name, value, file, line }, index) => (
                                    <div className="declaration" key={index} title={`${file}:${line}`}>
                                        <span>{name}</span>
                                        {value === null ? <small>{t('editor.hidden')}</small> : <code>{value}</code>}
                                        {file !== block.file && (
                                            <small>
                                                {file}:{line}
                                            </small>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                    <h3>{t('hosts.identity')}</h3>
                    <div className="card">
                        <Mappings block={block} identities={identities} />
                    </div>
                </>
            )}
            {aliases.map((alias) => {
                const machine = organization.aliases.get(alias);

                if (!machine) return null;

                return (
                    <section key={machine.id} className="metadata">
                        <h3>
                            {aliases.length > 1 && machine.icon && <MachineIcon name={machine.icon} />}{' '}
                            {aliases.length > 1 ? alias : t('hosts.details')}
                        </h3>
                        <div className="card">
                            {machine.description && <p>{machine.description}</p>}
                            <div className="membership">
                                <Folder aria-hidden="true" />
                                {machine.groups.map((id) => organization.names.get(id)).join(', ') ||
                                    t('hosts.ungrouped')}
                                <m.button
                                    type="button"
                                    aria-label={`${t('hosts.organize')} ${alias}`}
                                    disabled={loading}
                                    onClick={() => organization.select(machine.id)}
                                    {...press}
                                >
                                    {t('hosts.organize')}
                                </m.button>
                            </div>
                            <div className="notes">
                                <StickyNote aria-hidden="true" />
                                {t('organize.annotations')} · {machine.annotations.length}
                            </div>
                            {machine.annotations.map((note) => (
                                <p key={note.number}>{note.text}</p>
                            ))}
                        </div>
                    </section>
                );
            })}
        </>
    );
}
