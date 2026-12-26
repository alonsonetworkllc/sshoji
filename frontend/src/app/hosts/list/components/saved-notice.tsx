import { Check } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import type { useHostList } from '@/app/hosts/list/use-host-list';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { fadeIn, snap } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './saved-notice.scss';

interface Props {
    hosts: ReturnType<typeof useHostList>;
    disabled?: boolean;
}

export function SavedNotice({ hosts: { notice, restore }, disabled }: Props) {
    const { t } = useLocalize();

    return (
        <AnimatePresence>
            {notice && (
                <m.div className="saved-notice" role="status" {...fadeIn} exit={{ opacity: 0 }} transition={snap}>
                    <Check aria-hidden="true" />
                    <div>
                        <strong>{t(notice.restored ? 'hosts.restored' : 'hosts.saved')}</strong>
                        {notice.backup && (
                            <p>
                                {t('hosts.backup')} <code>{notice.backup}</code>
                            </p>
                        )}
                    </div>
                    <ShortcutButton
                        shortcut="undo"
                        type="button"
                        disabled={disabled}
                        onClick={() => restore(notice.version)}
                    >
                        {t('hosts.undo')}
                    </ShortcutButton>
                </m.div>
            )}
        </AnimatePresence>
    );
}
