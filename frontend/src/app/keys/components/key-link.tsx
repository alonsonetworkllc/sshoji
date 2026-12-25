import { LinkButton } from '@/components/ui/button/link-button';
import { PathName } from '@/components/ui/path/path-name';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';

interface Props {
    path: string;
    /** The key to open when the path is written another way. */
    target?: string;
    open?: (path: string) => void;
}

export function KeyLink({ path, target = path, open }: Props) {
    const { t } = useLocalize();

    if (!open) return <PathName path={path} />;

    return (
        <Hint text={t('keys.openKey', { path: target })}>
            <LinkButton aria-label={target} onClick={() => open(target)}>
                <PathName path={path} />
            </LinkButton>
        </Hint>
    );
}
