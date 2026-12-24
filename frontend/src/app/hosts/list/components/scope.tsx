import { Server, Asterisk } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Inventory } from '@/app/keys/types';
import type { useEditHost } from '@/app/hosts/edit/use-edit-host';
import { EditorActions } from '@/app/hosts/edit/components/actions';
import { TestDraft } from '@/app/hosts/edit/components/test-draft';
import { InspectorFields } from './inspector-fields';
import type { HostBlock } from '@/app/hosts/types';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';
import { useLocalize } from '@/core/providers';
import type { OrganizationIndex } from '../use-organization';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import { Mappings } from './mappings';
import { Declarations } from './declarations';
import { Hint } from '@/components/ui/tooltip/hint';

export interface HostRow {
    id: string;
    name: string;
    aliases: string[];
    identities?: MappedKey[];
    block: HostBlock;
    organization: OrganizationIndex;
}

interface ScopeProps {
    block?: HostBlock;
    aliases: string[];
    name: string;
    identities?: MappedKey[];
    organization?: OrganizationIndex;
    symbol?: ReactNode;
    editor?: ReturnType<typeof useEditHost>;
    loading: boolean;
    onOpenKey?: (path: string) => void;
    inventory?: Inventory;
    testConnection?: ReactNode;
}

export function Scope({
    block,
    aliases,
    name,
    identities,
    editor,
    loading,
    organization,
    symbol,
    onOpenKey,
    inventory,
    testConnection,
}: ScopeProps) {
    const { t } = useLocalize();
    const icon = organization?.aliases.get(aliases[0])?.icon;
    const pattern = aliases.some((alias) => /[*?]/.test(alias) || alias.startsWith('!'));
    const allHosts = aliases.length === 1 && aliases[0] === '*';
    const Glyph = pattern ? Asterisk : Server;

    return (
        <>
            <header className="subject">
                {symbol ?? (
                    <span className="symbol">{icon ? <MachineIcon name={icon} /> : <Glyph aria-hidden="true" />}</span>
                )}
                <div className="title">
                    {!allHosts && editor && !editor.multiple ? (
                        <editor.form.AppField name="alias">
                            {(field) => (
                                <field.TextField
                                    label={t('editor.alias')}
                                    placeholder={!block ? t('editor.create') : undefined}
                                    required
                                />
                            )}
                        </editor.form.AppField>
                    ) : (
                        <h2>{allHosts ? t('hosts.allHosts') : (editor?.defaults.alias ?? name)}</h2>
                    )}
                    <small>
                        {pattern && `${t('hosts.rule')} · `}
                        {block && `${block.file}:${block.line}`}
                    </small>
                </div>
                {!pattern && !loading && testConnection}
                {!pattern && aliases.length <= 1 && editor?.dirty && !editor.needsReload && !editor.inspecting && (
                    <TestDraft editor={editor} />
                )}
                {editor && <EditorActions editor={editor} inline />}
            </header>
            {block && block.conditions.length > 0 && (
                <p>
                    {t('hosts.conditions')}: {block.conditions.join(' / ')}
                </p>
            )}
            {block?.readOnly && (
                <p>
                    <strong>{t('hosts.locked')}</strong> · {t(`hosts.reasons.${block.readOnly}`)}
                </p>
            )}
            {editor ? (
                <InspectorFields
                    editor={editor}
                    block={block}
                    identities={identities}
                    onOpenKey={onOpenKey}
                    inventory={inventory}
                    organization={organization}
                />
            ) : (
                block && (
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
                                        <Hint key={index} text={`${file}:${line}`}>
                                            <div
                                                className="declaration"
                                                tabIndex={0}
                                                aria-description={`${file}:${line}`}
                                            >
                                                <span>{name}</span>
                                                {value === null ? (
                                                    <small>{t('editor.hidden')}</small>
                                                ) : (
                                                    <code>{value}</code>
                                                )}
                                                {file !== block.file && (
                                                    <small>
                                                        {file}:{line}
                                                    </small>
                                                )}
                                            </div>
                                        </Hint>
                                    ))}
                                </div>
                            </>
                        )}
                        <h3>{t('hosts.identity')}</h3>
                        <div className="card">
                            <Mappings block={block} identities={identities} onOpenKey={onOpenKey} />
                        </div>
                    </>
                )
            )}
        </>
    );
}
