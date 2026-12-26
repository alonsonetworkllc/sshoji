import { installable, keyGlyph } from '@/app/keys/rules';
import type { KeyEntry } from '@/app/keys/types';
import { GroupedPicker } from '@/app/workspace/groups/grouped-picker';
import { groupsFor } from '@/app/workspace/rules';
import type { Workspace } from '@/app/workspace/types';
import { baseName } from '@/core/path';
import { useLocalize } from '@/core/providers';

interface Props {
    host: string;
    keys: KeyEntry[];
    workspace: Workspace | null | undefined;
    close: () => void;
    choose: (path: string) => void;
}

export function KeyChoice({ host, keys, workspace, close, choose }: Props) {
    const { t } = useLocalize();
    const memberships = new Map(workspace?.keys?.map(({ path, groups }) => [path, groups]));

    const items = keys.filter(installable).map(({ path, kind }) => {
        const Glyph = keyGlyph(kind);

        return {
            id: path,
            label: baseName(path),
            detail: `${path} · ${t(`keys.${kind}`)}`,
            icon: <Glyph />,
            groups: memberships.get(path) ?? [],
        };
    });

    return (
        <GroupedPicker
            title={t('keyInstall.chooseKey')}
            subtitle={host}
            searchLabel={t('keys.search')}
            empty={t('keyInstall.noKeys')}
            items={items}
            groups={groupsFor('key', workspace?.groups)}
            onSelect={choose}
            close={close}
        />
    );
}
