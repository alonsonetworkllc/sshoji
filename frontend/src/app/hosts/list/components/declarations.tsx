import type { HostBlock } from '@/app/hosts/types';
import { useLocalize } from '@/core/providers';
import { Declaration } from './declaration';

interface Props {
    block: HostBlock;
    identities?: boolean;
}

export function Declarations({ block, identities = false }: Props) {
    const { t } = useLocalize();
    const settings = block.settings.filter((setting) => (setting.name === 'IdentityFile') === identities);
    const labels = { HostName: t('hosts.destination'), Port: t('hosts.port'), User: t('hosts.user') };

    if (!settings.length) return <small>{t('hosts.undeclared')}</small>;

    return settings.map(({ file, line, name, value }, index) => (
        <Declaration
            key={index}
            label={name === 'IdentityFile' ? undefined : labels[name]}
            value={value}
            location={`${file}:${line}`}
            foreign={file !== block.file}
        />
    ));
}
