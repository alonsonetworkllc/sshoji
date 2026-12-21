import type { HostBlock } from '@/app/hosts/types';
import { useLocalize } from '@/core/providers';

interface Props {
    block: HostBlock;
    identities?: boolean;
}

export function Declarations({ block, identities = false }: Props) {
    const { t } = useLocalize();
    const settings = block.settings.filter((setting) => (setting.name === 'IdentityFile') === identities);
    const labels = { HostName: t('hosts.destination'), Port: t('hosts.port'), User: t('hosts.user') };

    if (!settings.length) return <small>{t('hosts.undeclared')}</small>;

    return settings.map(({ file, line, name, value }, index) => {
        const location = `${file}:${line}`;

        return (
            <div className="declaration" key={index}>
                {name !== 'IdentityFile' && <span>{labels[name]}</span>}
                <code title={location}>{value}</code>
                {file !== block.file && <small>{location}</small>}
            </div>
        );
    });
}
