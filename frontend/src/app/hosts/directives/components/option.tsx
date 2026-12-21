import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { Switch, SwitchThumb } from '@ui-sdk/react/switch';
import { useState } from 'react';
import { controlFor, initialValue } from '@/app/hosts/directives/controls';
import { helpKey } from '@/app/hosts/directives/catalog';
import { useLocalize } from '@/core/providers';
import { useBoundField } from '@/components/ui/field/use-bound-field';
import './option.scss';

interface Props {
    keyword: string;
    label: string;
    locked: boolean;
    explain?: boolean;
    onUnset?: () => void;
}

export function Option({ keyword, label, locked, explain, onUnset }: Props) {
    const { t } = useLocalize();
    const { field } = useBoundField();
    const value = field.state.value ?? '';
    const [editingText, setEditingText] = useState(false);
    const pending = !!onUnset;
    const unset = pending && !value;
    const kind = editingText ? 'text' : controlFor(keyword, unset ? initialValue(keyword) : value, pending);
    const checked = /^(yes|true)$/i.test(value);
    const state = checked ? 'directives.yes' : 'directives.no';
    const status = explain && kind === 'switch' && t(unset ? 'directives.unset' : state);

    function change(next: string) {
        if (onUnset && !next.trim()) return onUnset();

        field.handleChange(next);
    }

    return (
        <Field className="field" name={field.name}>
            <FieldLabel>{label}</FieldLabel>
            {explain && (
                <FieldDescription>
                    {status && <span className="spoken">{status}.</span>}
                    {t(`directives.help.${helpKey(keyword)}`)}
                </FieldDescription>
            )}
            {kind === 'switch' ? (
                <>
                    {status && <small aria-hidden="true">{status}</small>}
                    <Switch
                        className="toggle"
                        checked={checked}
                        disabled={locked}
                        onCheckedChange={(checked) => field.handleChange(checked ? 'yes' : 'no')}
                        onBlur={field.handleBlur}
                    >
                        <SwitchThumb />
                    </Switch>
                </>
            ) : (
                <Input
                    type={kind}
                    placeholder={pending ? t('directives.unset') : undefined}
                    readOnly={locked}
                    autoComplete="off"
                    spellCheck={false}
                    value={value}
                    onValueChange={change}
                    onFocus={() => setEditingText(kind === 'text')}
                    onBlur={() => {
                        setEditingText(false);
                        field.handleBlur();
                    }}
                />
            )}
        </Field>
    );
}
