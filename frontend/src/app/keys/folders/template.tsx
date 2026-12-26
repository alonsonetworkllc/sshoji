import { attempt } from '@logosdx/utils';
import { FolderKey, Plus, TriangleAlert, X } from 'lucide-react';
import { useState } from 'react';
import { chooseKeyFolder, forgetKeyFolder } from '@/app/keys/api';
import { folderFilter } from '@/app/keys/rules';
import type { KeyFolder } from '@/app/keys/types';
import { IconButton } from '@/components/ui/button/icon-button';
import { ContextMenu } from '@/components/ui/menu/context-menu';
import { ContextMenuItem } from '@/components/ui/menu/context-menu-item';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';

interface Props {
    folders: KeyFolder[];
    selected: string;
    disabled: boolean;
    onSelect: (filter: string) => void;
    refreshKeys: () => void;
}

/** Saved folders whose keys are always listed. */
export function KeyFolders({ folders, selected, disabled, onSelect, refreshKeys }: Props) {
    const { t } = useLocalize();
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    async function run(action: () => Promise<boolean | void>) {
        setBusy(true);
        setFailed(false);

        const [, error] = await attempt(action);

        setBusy(false);
        setFailed(!!error);

        if (!error) refreshKeys();
    }

    return (
        <nav aria-label={t('keyList.folders.title')} className="groups">
            <header>
                <h2>{t('keyList.folders.title')}</h2>
                <IconButton
                    label={t('keyList.folders.add')}
                    disabled={disabled || busy}
                    onClick={() => void run(chooseKeyFolder)}
                >
                    <Plus aria-hidden="true" />
                </IconButton>
            </header>
            {folders.map(({ path, missing }) => (
                <ContextMenu
                    key={path}
                    disabled={disabled || busy}
                    items={
                        <ContextMenuItem
                            icon={<X aria-hidden="true" />}
                            onSelect={() => void run(() => forgetKeyFolder(path))}
                        >
                            {t('keyList.folders.forget')}
                        </ContextMenuItem>
                    }
                >
                    <div>
                        <Hint text={missing ? t('keyList.folders.missing', { path }) : path}>
                            <button
                                type="button"
                                disabled={disabled}
                                aria-pressed={selected === folderFilter(path)}
                                onClick={() => onSelect(folderFilter(path))}
                            >
                                {missing ? <TriangleAlert aria-hidden="true" /> : <FolderKey aria-hidden="true" />}
                                {/* Project folders often share a name, such as .devops. */}
                                <span>{path.split(/[/\\]/).filter(Boolean).slice(-2).join('/')}</span>
                            </button>
                        </Hint>
                    </div>
                </ContextMenu>
            ))}
            {failed && <small role="alert">{t('keyList.folders.failed')}</small>}
        </nav>
    );
}
