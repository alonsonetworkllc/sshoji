import { History } from 'lucide-react';
import { useVersions } from '@/app/hosts/versions/use-versions';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
import { useLocalize } from '@/core/providers';
import { formatDate } from '@/shared/format-date';

interface Props {
    onRestore: (version: number) => void;
    close: () => void;
}

export function Versions({ onRestore, close }: Props) {
    const { t, locale } = useLocalize();
    const versions = useVersions();

    const items = (versions ?? []).map(({ id, file, alias, change, savedAt }) => ({
        id: String(id),
        label: t(`hosts.versions.${change}`, { alias: alias === '*' ? t('hosts.allHosts') : alias }),
        detail: `${formatDate(savedAt, locale)} · ${file}`,
        icon: <History />,
    }));

    return (
        <PickerDialog
            title={t('hosts.versions.title')}
            subtitle={t('hosts.versions.subtitle')}
            searchLabel={t('hosts.versions.search')}
            empty={t(versions === undefined ? 'hosts.versions.loading' : 'hosts.versions.empty')}
            error={versions === null ? t('hosts.versions.failed') : undefined}
            items={items}
            onSelect={(id) => onRestore(Number(id))}
            close={close}
        />
    );
}
