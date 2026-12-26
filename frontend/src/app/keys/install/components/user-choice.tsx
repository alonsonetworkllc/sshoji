import { useState } from 'react';
import { UserRound } from 'lucide-react';
import * as m from 'motion/react-m';
import type { Account } from '@/app/keys/install/types';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface Props {
    host: string;
    path: string;
    accounts: Account[];
    error?: string;
    close: () => void;
    choose: (user: string) => void;
}

export function UserChoice({ host, path, accounts, error, close, choose }: Props) {
    const { t } = useLocalize();
    const [system, setSystem] = useState(false);
    const people = accounts.filter(({ login, current }) => login || current);

    const items = (system ? accounts : people).map(({ name, home, login, current, installable }) => {
        const facts = [
            home,
            current && t('keyInstall.current'),
            !login && t('keyInstall.noLogin'),
            !installable && t('keyInstall.notAllowed'),
        ];

        return {
            id: name,
            label: name,
            detail: facts.filter(Boolean).join(' · '),
            icon: <UserRound />,
            disabled: !installable,
        };
    });

    return (
        <PickerDialog
            title={t('keyInstall.chooseUser', { host })}
            subtitle={path}
            searchLabel={t('keyInstall.searchUsers')}
            empty={t('keyInstall.noUsers')}
            items={items}
            onSelect={choose}
            close={close}
            error={error}
            action={
                people.length < accounts.length && (
                    <m.button type="button" onClick={() => setSystem(!system)} {...press}>
                        {t(system ? 'keyInstall.hideSystem' : 'keyInstall.showSystem')}
                    </m.button>
                )
            }
        />
    );
}
