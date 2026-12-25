import { attempt } from '@logosdx/utils';
import { MenuSeparator } from '@ui-sdk/react/menu';
import { ArrowRightLeft, Copy, FolderOpen, FolderSearch } from 'lucide-react';
import type { ReactElement } from 'react';
import { revealItem } from '@/app/files/api';
import type { Pane } from '@/app/files/use-pane';
import { ContextMenu } from '@/components/ui/menu/context-menu';
import { ContextMenuItem } from '@/components/ui/menu/context-menu-item';
import { useLocalize } from '@/core/providers';

interface Props {
    pane: Pane;
    /** The name of the other side, when it can receive a copy. */
    destination: string | undefined;
    /** The right-click landed on empty space, so the menu is about the open folder. */
    background: boolean;
    disabled: boolean;
    copy: () => void;
    onFailure: (message: string) => void;
    children: ReactElement;
}

/** Actions on the selection, or on the open folder. */
export function FileMenu({ pane, destination, background, disabled, copy, onFailure, children }: Props) {
    const { t } = useLocalize();
    const { place, location, root, selected, enter } = pane;
    const items = background ? [] : selected;
    const paths = items.length ? items.map(({ path }) => path) : [root];
    const folder = items.length === 1 && items[0].entry.folder ? items[0].path : undefined;

    async function show() {
        const error = location && (await revealItem(location.id, paths[0]));

        if (error) onFailure(t(`files.errors.${error}`));
    }

    async function copyPaths() {
        const [, error] = await attempt(async () => navigator.clipboard.writeText(paths.join('\n')));

        if (error) onFailure(t('organize.copyFailed'));
    }

    const actions = (
        <>
            {folder && (
                <ContextMenuItem icon={<FolderOpen aria-hidden="true" />} onSelect={() => enter(folder)}>
                    {t('files.open')}
                </ContextMenuItem>
            )}
            {place?.id === 'local' && (
                <ContextMenuItem
                    icon={<FolderSearch aria-hidden="true" />}
                    disabled={paths.length > 1}
                    onSelect={() => void show()}
                >
                    {t('files.showInFinder')}
                </ContextMenuItem>
            )}
            <ContextMenuItem icon={<Copy aria-hidden="true" />} onSelect={() => void copyPaths()}>
                {t('organize.copyPath')}
            </ContextMenuItem>
            {destination && !!items.length && (
                <>
                    <MenuSeparator />
                    <ContextMenuItem icon={<ArrowRightLeft aria-hidden="true" />} disabled={disabled} onSelect={copy}>
                        {t('files.copyTo', { place: destination })}
                    </ContextMenuItem>
                </>
            )}
        </>
    );

    return <ContextMenu items={actions}>{children}</ContextMenu>;
}
