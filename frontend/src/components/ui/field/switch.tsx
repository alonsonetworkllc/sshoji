import { FieldShell } from './shell';
import { Toggle } from './toggle';
import { useBoundField } from './use-bound-field';

interface Props {
    label: string;
    description?: string;
    inverted?: boolean;
    onChange?: (value: boolean) => void;
}

export function SwitchField({ label, description, inverted = false, onChange }: Props) {
    const { field, error } = useBoundField<boolean>();

    return (
        <FieldShell name={field.name} label={label} description={description} error={error} className="switch">
            <Toggle
                checked={inverted ? !field.state.value : field.state.value}
                onCheckedChange={(checked) => (onChange ?? field.handleChange)(inverted ? !checked : checked)}
                onBlur={field.handleBlur}
            />
        </FieldShell>
    );
}
