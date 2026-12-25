import { Input } from '@ui-sdk/react/input';
import { Search, X } from 'lucide-react';
import * as m from 'motion/react-m';
import { useRef, type KeyboardEventHandler } from 'react';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './search.scss';

interface Props {
    label: string;
    placeholder?: string;
    value: string;
    onChange: (next: string) => void;
    onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
}

export function SearchField({ label, placeholder, value, onChange, onKeyDown }: Props) {
    const { t } = useLocalize();
    const input = useRef<HTMLInputElement>(null);

    function reset() {
        onChange('');
        input.current?.focus();
    }

    return (
        <div className="search">
            <Search aria-hidden="true" />
            <Input
                ref={input}
                type="search"
                aria-label={label}
                placeholder={placeholder ?? label}
                value={value}
                onValueChange={onChange}
                onKeyDown={onKeyDown}
                autoComplete="off"
                spellCheck={false}
            />
            {value && (
                <m.button type="button" aria-label={t('app.clearSearch')} onClick={reset} {...press}>
                    <X aria-hidden="true" />
                </m.button>
            )}
        </div>
    );
}
