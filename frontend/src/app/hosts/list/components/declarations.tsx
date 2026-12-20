import type { HostBlock } from '@/app/hosts/types';
import { useLocalize } from '@/core/providers';

interface Props {
    block: HostBlock;
    identities: boolean;
}

export function Declarations({ block, identities }: Props) {
    const { t } = useLocalize();
    const settings = block.settings.filter((setting) => (setting.name === 'IdentityFile') === identities);

    if (!settings.length) return <small>{t('hosts.undeclared')}</small>;

    return settings.map(({ file, line, name, value }, index) => {
        const location = `${file}:${line}`;

        return (
            <div className="declaration" key={index}>
                {name === 'User' && <small>{t('hosts.user')} </small>}
                {name === 'Port' && <small>{t('hosts.port')} </small>}
                <code title={location}>{value}</code>
                {file !== block.file && <small> {location}</small>}
            </div>
        );
    });
}
