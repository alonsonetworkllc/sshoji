import { useId, useState } from 'react';
import { CircleOff } from 'lucide-react';
import { iconCategories, iconGroups, MachineIcon } from '@/app/workspace/organize/components/icon';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';
import './icon-picker.scss';

interface Props {
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
}

export function IconPicker({ value, onChange, disabled }: Props) {
    const { t } = useLocalize();
    const [query, setQuery] = useState('');
    const id = useId();
    const search = query.trim().toLocaleLowerCase();
    const none = t('organize.none');

    const hasMatch =
        none.toLocaleLowerCase().includes(search) ||
        iconCategories.some((category) =>
            iconGroups[category].some((name) => t(`organize.icons.${name}`).toLocaleLowerCase().includes(search)),
        );

    return (
        <fieldset className="icon-picker" disabled={disabled}>
            <legend>{t('organize.icon')}</legend>
            <input
                type="search"
                aria-label={t('organize.searchIcons')}
                placeholder={t('organize.searchIcons')}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
            />
            <div className="icon-results">
                {!hasMatch && <p>{t('organize.noIcons')}</p>}
                {none.toLocaleLowerCase().includes(search) && (
                    <Hint text={none}>
                        <label>
                            <input type="radio" name={id} checked={value === ''} onChange={() => onChange('')} />
                            <CircleOff aria-hidden="true" />
                            <span>{none}</span>
                        </label>
                    </Hint>
                )}
                {iconCategories.map((category) => {
                    const matches = iconGroups[category].filter((name) =>
                        t(`organize.icons.${name}`).toLocaleLowerCase().includes(search),
                    );

                    if (!matches.length) return null;

                    return (
                        <div className="icon-category" key={category}>
                            <h4>{t(`organize.iconCategories.${category}`)}</h4>
                            <div>
                                {matches.map((name) => (
                                    <Hint key={name} text={t(`organize.icons.${name}`)}>
                                        <label>
                                            <input
                                                type="radio"
                                                name={id}
                                                checked={value === name}
                                                onChange={() => onChange(name)}
                                            />
                                            <MachineIcon name={name} />
                                            <span>{t(`organize.icons.${name}`)}</span>
                                        </label>
                                    </Hint>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </fieldset>
    );
}
