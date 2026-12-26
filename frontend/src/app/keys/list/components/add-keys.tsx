import { FileSearch, FolderSearch, Import, KeyRound, Plus } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import * as m from 'motion/react-m';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@ui-sdk/react/menu';
import { chooseKeyFile, chooseKeyFolder } from '@/app/keys/api';
import { useShortcutTarget } from '@/components/ui/shortcut/use-shortcut-target';
import { ShortcutHint } from '@/components/ui/tooltip/shortcut-hint';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { bindings } from '@/core/shortcuts';

interface Props {
    trigger: RefObject<HTMLButtonElement | null>;
    disabled: boolean;
    locked: boolean;
    onGenerate: () => void;
    onImport: () => void;
    onChoose: (pick: () => Promise<boolean>) => void;
}

/** Offers every way to add a key. `locked` covers the actions that change what the list reads. */
export function AddKeys({ trigger, disabled, locked, onGenerate, onImport, onChoose }: Props) {
    const { t } = useLocalize();

    useShortcutTarget('new', trigger);

    function item(name: 'generate' | 'import' | 'file' | 'folder', icon: ReactNode, onSelect: () => void) {
        return (
            <MenuItem value={name} disabled={locked && (name === 'file' || name === 'folder')} onSelect={onSelect}>
                {icon}
                <span>
                    {t(`keyList.add.${name}`)}
                    <small>{t(`keyList.add.${name}Info`)}</small>
                </span>
            </MenuItem>
        );
    }

    return (
        <Menu>
            <ShortcutHint text={t('keyList.add.title')} shortcut="new">
                <MenuTrigger
                    ref={trigger}
                    aria-label={t('keyList.add.title')}
                    aria-keyshortcuts={bindings.new.keys}
                    disabled={disabled}
                    render={<m.button type="button" {...press} />}
                >
                    <Plus aria-hidden="true" />
                </MenuTrigger>
            </ShortcutHint>
            <MenuContent className="add-keys" align="end">
                {item('generate', <KeyRound aria-hidden="true" />, onGenerate)}
                {item('import', <Import aria-hidden="true" />, onImport)}
                <MenuSeparator />
                {item('file', <FileSearch aria-hidden="true" />, () => onChoose(chooseKeyFile))}
                {item('folder', <FolderSearch aria-hidden="true" />, () => onChoose(chooseKeyFolder))}
            </MenuContent>
        </Menu>
    );
}
