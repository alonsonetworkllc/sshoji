import { ChevronRight, SlidersHorizontal } from 'lucide-react';
import * as m from 'motion/react-m';
import type { RefObject } from 'react';
import { Option } from '@/app/hosts/directives/components/option';
import type { useAdditional } from '../use-additional';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface Props {
    additional: ReturnType<typeof useAdditional>;
    applied: boolean;
    trigger: RefObject<HTMLButtonElement | null>;
    open: () => void;
    inspecting: boolean;
    opening: boolean;
    needsReload: boolean;
}

/** Show the block settings that are not editable in the connection or identity fields. */
export function Additional({ additional, applied, trigger, open, inspecting, opening, needsReload }: Props) {
    const { t } = useLocalize();
    const label = t(opening ? 'editor.loading' : 'editor.all');
    const { rows, form } = additional;

    return (
        <section className="additional" aria-label={t('editor.additional')}>
            <m.button
                ref={trigger}
                type="button"
                aria-haspopup="dialog"
                aria-label={label}
                disabled={inspecting || opening || needsReload}
                onClick={open}
                {...press}
            >
                <SlidersHorizontal aria-hidden="true" />
                <span>
                    {label}
                    <small>{t(inspecting ? 'editor.reading' : 'editor.options')}</small>
                </span>
                <ChevronRight aria-hidden="true" />
            </m.button>
            {applied && <p role="status">{t('editor.applied')}</p>}
            {rows.map(({ index, label, key, locked }) => (
                <form.AppField key={index} name={`line${index}`}>
                    {() => <Option keyword={key} label={label} locked={locked} />}
                </form.AppField>
            ))}
        </section>
    );
}
