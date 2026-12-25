import { CopyButton } from '@/components/ui/copy/copy-button';

export function CopyRow({ name, value }: { name: string; value: string }) {
    return (
        <div className="copy-row">
            <div>
                <small>{name}</small>
                <code>{value}</code>
            </div>
            <CopyButton value={value} name={name} />
        </div>
    );
}
