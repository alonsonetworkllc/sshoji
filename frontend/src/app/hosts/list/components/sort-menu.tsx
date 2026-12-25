import {
    Menu,
    MenuCheckboxItem,
    MenuContent,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuTrigger,
} from '@ui-sdk/react/menu';
import { ArrowUpDown, Check } from 'lucide-react';
import type { useSettings } from '@/app/workspace/settings/use-settings';
import type { HostSort } from '@/app/workspace/types';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';

const sorts: HostSort[] = ['config', 'name', 'lastConnected'];

export function SortMenu({ settings: { settings, save } }: { settings: ReturnType<typeof useSettings> }) {
    const { t } = useLocalize();

    if (!settings) return null;

    return (
        <Menu>
            <MenuTrigger
                render={
                    <IconButton label={t('hosts.sort')} hint={t('hosts.sortHint')}>
                        <ArrowUpDown aria-hidden="true" />
                    </IconButton>
                }
            />
            <MenuContent align="end">
                <MenuRadioGroup value={settings.hostSort} onValueChange={(hostSort) => void save({ hostSort })}>
                    {sorts.map((sort) => (
                        <MenuRadioItem key={sort} value={sort} closeOnSelect>
                            <span>{t(`hosts.sorts.${sort}`)}</span>
                            {settings.hostSort === sort && <Check className="trailing" aria-hidden="true" />}
                        </MenuRadioItem>
                    ))}
                </MenuRadioGroup>
                <MenuSeparator />
                <MenuCheckboxItem
                    value="reverse"
                    closeOnSelect
                    checked={settings.sortReversed}
                    onCheckedChange={(sortReversed) => void save({ sortReversed })}
                >
                    <span>{t('hosts.reverse')}</span>
                    {settings.sortReversed && <Check className="trailing" aria-hidden="true" />}
                </MenuCheckboxItem>
            </MenuContent>
        </Menu>
    );
}
