import { Server, Asterisk } from 'lucide-react';
import type { ReactNode } from 'react';
import { isPattern } from '@/app/hosts/rules';
import type { Inventory } from '@/app/keys/types';
import type { useEditHost } from '@/app/hosts/edit/use-edit-host';
import { EditorActions } from '@/app/hosts/edit/components/actions';
import { TestDraft } from '@/app/hosts/edit/components/test-draft';
import { InspectorFields } from './inspector-fields';
import type { HostBlock } from '@/app/hosts/types';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';
import { CopyButton } from '@/components/ui/copy/copy-button';
import { useLocalize } from '@/core/providers';
import type { OrganizationIndex } from '../use-organization';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import { Mappings } from './mappings';
import { Declaration } from './declaration';
import { Declarations } from './declarations';

export interface HostRow {
    id: string;
    name: string;
    aliases: string[];
    identities?: MappedKey[];
    block: HostBlock;
    organization: OrganizationIndex;
    favorite: boolean;
    lastConnected: number | null;
    forwarding: boolean;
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
    actions?: ReactNode;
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
    actions,
}: ScopeProps) {
    const { t } = useLocalize();
    const icon = organization?.aliases.get(aliases[0])?.icon;
    const pattern = aliases.some(isPattern);
    const allHosts = aliases.length === 1 && aliases[0] === '*';

    return (
        <>
            <header className="subject">
                {symbol ?? (
                    <span className="symbol">
                        <MachineIcon name={icon} fallback={pattern ? Asterisk : Server} />
                    </span>
                )}
                <div className="title">
                    <div className="heading">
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
                        {block && !allHosts && aliases.length === 1 && (
                            <CopyButton value={aliases[0]} name={t('editor.alias')} />
                        )}
                    </div>
                    <small>
                        {pattern && `${t('hosts.rule')} · `}
                        {block && `${block.file}:${block.line}`}
                    </small>
                </div>
                {!pattern && !loading && actions}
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
                                        <Declaration
                                            key={index}
                                            label={name}
                                            value={value}
                                            location={`${file}:${line}`}
                                            foreign={file !== block.file}
                                        />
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
