import { KeyRound, Server, ShieldCheck, SquareTerminal } from 'lucide-react';
import * as m from 'motion/react-m';
import { HostList } from '@/app/hosts/list/template';
import { SidebarTabs } from '@/components/ui/tabs/tabs';
import { Reference } from '@/components/templates/reference/reference';
import { riseIn } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './style.scss';

export function Workspace() {
    const { t } = useLocalize();
    return (
        <m.main className="workspace" {...riseIn}>
            <SidebarTabs
                brand={
                    <div className="brand">
                        <SquareTerminal aria-hidden="true" />
                        {t('app.name')}
                    </div>
                }
                label={t('app.workspace')}
                sections={[
                    {
                        value: 'hosts',
                        label: t('hosts.title'),
                        icon: <Server aria-hidden="true" />,
                        content: <HostList />,
                    },
                    {
                        value: 'keys',
                        label: t('keys.title'),
                        icon: <KeyRound aria-hidden="true" />,
                        content: (
                            <Reference
                                title={t('keys.title')}
                                summary={t('keys.summary')}
                                source="~/.ssh/"
                                heading={t('app.reference')}
                                entries={[
                                    ['id_ed25519', t('keys.private')],
                                    ['id_ed25519.pub', t('keys.public')],
                                    ['.pem', t('keys.pem')],
                                    ['IdentityFile', t('keys.outside')],
                                ]}
                            />
                        ),
                    },
                ]}
            />
            <footer>
                <ShieldCheck aria-hidden="true" />
                {t('app.privacy')}
                <span>{t('app.readOnly')}</span>
            </footer>
        </m.main>
    );
}
