import type { HostBlock } from '@/app/hosts/types';
import { Declarations } from '@/app/hosts/list/components/declarations';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';
import { useLocalize } from '@/core/providers';

interface Props {
    block: HostBlock;
    identities?: MappedKey[];
}

export function Mappings({ block, identities }: Props) {
    const { t } = useLocalize();

    if (!identities?.length) return <Declarations block={block} identities />;

    const declared = block.settings.filter((setting) => setting.name === 'IdentityFile');

    const inherited = identities.filter(
        ({ link }) => link.origin !== 'explicit' && !declared.some((setting) => setting.value === link.declared),
    );

    return (
        <>
            {declared.map(({ value, file, line }, index) => {
                const match = identities.find(({ link }) => link.declared === value);

                return (
                    <div className="declaration" key={index}>
                        <code title={`${file}:${line}`}>{value}</code>
                        {file !== block.file && (
                            <small>
                                {' '}
                                {file}:{line}
                            </small>
                        )}
                        {match && (
                            <small>
                                {' '}
                                {t(`keys.${match.link.origin}`)} · {t(`keys.${match.key.status}`)}
                            </small>
                        )}
                    </div>
                );
            })}
            {inherited.map(({ key, link }, index) => (
                <div className="declaration" key={index}>
                    <code>{key.path}</code>
                    <small>
                        {' '}
                        {block.aliases.length > 1 && `${link.alias} · `}
                        {t(`keys.${link.origin}`)} · {t(`keys.${key.status}`)}
                    </small>
                </div>
            ))}
        </>
    );
}
