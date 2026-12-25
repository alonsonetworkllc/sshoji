import { CopyButton } from '@/components/ui/copy/copy-button';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';

interface Props {
    label?: string;
    /** Null when the reader held back a sensitive value. */
    value: string | null;
    location: string;
    /** The value comes from another file than its host. */
    foreign: boolean;
}

export function Declaration({ label, value, location, foreign }: Props) {
    const { t } = useLocalize();
    const Value = value === null ? 'small' : 'code';

    return (
        <div className="declaration">
            {label && <span>{label}</span>}
            <Hint text={location}>
                <Value tabIndex={0} aria-description={location}>
                    {value ?? t('editor.hidden')}
                </Value>
            </Hint>
            {label && value !== null && <CopyButton value={value} name={label} />}
            {foreign && <small>{location}</small>}
        </div>
    );
}
