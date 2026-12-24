import type { HostBlock } from '@/app/hosts/types';
import { Declarations } from '@/app/hosts/list/components/declarations';
import type { MappedKey } from '@/app/workspace/overview/use-workspace';
import { useLocalize } from '@/core/providers';
import { PathName } from '@/components/ui/path/path-name';
import { Hint } from '@/components/ui/tooltip/hint';

interface Props {
    block: HostBlock;
    identities?: MappedKey[];
    onOpenKey?: (path: string) => void;
}

export function Mappings({ block, identities, onOpenKey }: Props) {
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
                        {match && onOpenKey ? (
                            <button type="button" aria-label={match.key.path} onClick={() => onOpenKey(match.key.path)}>
                                <PathName path={match.key.path} />
                            </button>
                        ) : (
                            <Hint text={`${file}:${line}`}>
                                <PathName path={value} tabIndex={0} aria-description={`${file}:${line}`} />
                            </Hint>
                        )}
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
                    {onOpenKey ? (
                        <button type="button" aria-label={key.path} onClick={() => onOpenKey(key.path)}>
                            <PathName path={key.path} />
                        </button>
                    ) : (
                        <PathName path={key.path} />
                    )}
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
