import { Declarations } from '@/app/hosts/list/components/declarations';
import { inheritedKeys } from '@/app/hosts/rules';
import type { HostBlock } from '@/app/hosts/types';
import { KeyLink } from '@/app/keys/components/key-link';
import { MappingStatus } from '@/app/keys/components/mapping-status';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';
import { PathName } from '@/components/ui/path/path-name';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';

interface Props {
    block: HostBlock;
    identities?: MappedKey[];
    onOpenKey?: (path: string) => void;
}

export function Mappings({ block, identities, onOpenKey }: Props) {
    const { t } = useLocalize();

    if (!identities?.length) return <Declarations block={block} identities />;

    const declared = block.settings.filter((setting) => setting.name === 'IdentityFile');

    const inherited = inheritedKeys(
        identities,
        declared.map((setting) => setting.value),
    );

    return (
        <>
            {declared.map(({ value, file, line }, index) => {
                const match = identities.find(({ link }) => link.declared === value);
                const location = `${file}:${line}`;
                const origin = t('hosts.setAt', { location });

                return (
                    <div className="declaration" key={index}>
                        {match && onOpenKey ? (
                            <KeyLink path={match.key.path} open={onOpenKey} />
                        ) : (
                            <Hint text={origin}>
                                <PathName path={value} tabIndex={0} aria-description={origin} />
                            </Hint>
                        )}
                        {file !== block.file && <small>{location}</small>}
                        {match && <MappingStatus mapping={match} />}
                    </div>
                );
            })}
            {inherited.map((mapping, index) => (
                <div className="declaration" key={index}>
                    <KeyLink path={mapping.key.path} open={onOpenKey} />
                    <MappingStatus mapping={mapping} showAlias={block.aliases.length > 1} />
                </div>
            ))}
        </>
    );
}
