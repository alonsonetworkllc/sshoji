import type { HostBlock } from '@/app/hosts/types';
import { useLocalize } from '@/core/providers';
import { CopyButton } from '@/components/ui/copy/copy-button';
import { Hint } from '@/components/ui/tooltip/hint';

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
                <Hint text={location}>
                    <code tabIndex={0} aria-description={location}>
                        {value}
                    </code>
                </Hint>
                {name !== 'IdentityFile' && <CopyButton value={value} name={labels[name]} />}
                {file !== block.file && <small>{location}</small>}
            </div>
        );
    });
}
