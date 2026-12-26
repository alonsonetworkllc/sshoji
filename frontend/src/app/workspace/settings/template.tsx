import { Monitor, Moon, Settings, Sun } from 'lucide-react';
import * as m from 'motion/react-m';
import type { ReactNode } from 'react';
import type { Theme } from '@/app/workspace/types';
import { TerminalIcon } from '@/app/workspace/settings/components/terminal-icon';
import type { useSettings } from '@/app/workspace/settings/use-settings';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { IconButton } from '@/components/ui/button/icon-button';
import { FormActions } from '@/components/ui/field/actions';
import { SegmentOptions } from '@/components/ui/field/segment-options';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

const themes: { value: Theme; icon: ReactNode }[] = [
    { value: 'system', icon: <Monitor aria-hidden="true" /> },
    { value: 'light', icon: <Sun aria-hidden="true" /> },
    { value: 'dark', icon: <Moon aria-hidden="true" /> },
];

export function SettingsButton({ settings }: { settings: ReturnType<typeof useSettings> }) {
    const { t } = useLocalize();
    const { settings: current, failed, save, opened, open, close } = settings;

    return (
        <>
            <IconButton label={t('settings.title')} hint={t('settings.hint')} aria-haspopup="dialog" onClick={open}>
                <Settings aria-hidden="true" />
            </IconButton>
            {opened && (
                <ActionDialog title={t('settings.title')} close={close} initialFocus=".close">
                    <div className="form-body">
                        <h3>{t('settings.theme')}</h3>
                        {current && (
                            <SegmentOptions
                                label={t('settings.theme')}
                                options={themes.map((theme) => ({
                                    ...theme,
                                    label: t(`settings.themes.${theme.value}`),
                                }))}
                                value={current.theme}
                                onChange={(theme) => void save({ theme })}
                            />
                        )}
                        <h3>{t('settings.terminal')}</h3>
                        <p>{t('settings.terminalHelp')}</p>
                        {current && current.terminals.length > 0 && (
                            <SegmentOptions
                                label={t('settings.terminal')}
                                options={current.terminals.map((value) => ({
                                    value,
                                    label: t(`settings.terminals.${value}`),
                                    icon: <TerminalIcon terminal={value} />,
                                }))}
                                value={current.terminal ?? ''}
                                onChange={(terminal) => void save({ terminal })}
                            />
                        )}
                        {current?.terminals.length === 0 && <p role="status">{t('settings.noTerminals')}</p>}
                    </div>
                    <FormActions>
                        {failed && <p role="alert">{t('settings.failed')}</p>}
                        <m.button type="button" className="close" onClick={close} {...press}>
                            {t('organize.done')}
                        </m.button>
                    </FormActions>
                </ActionDialog>
            )}
        </>
    );
}
