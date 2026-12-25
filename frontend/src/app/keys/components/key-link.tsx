import { LinkButton } from '@/components/ui/button/link-button';
import { PathName } from '@/components/ui/path/path-name';

interface Props {
    path: string;
    /** The key to open when the path is written another way. */
    target?: string;
    open?: (path: string) => void;
}

export function KeyLink({ path, target = path, open }: Props) {
    if (!open) return <PathName path={path} />;

    return (
        <LinkButton aria-label={target} onClick={() => open(target)}>
            <PathName path={path} />
        </LinkButton>
    );
}
