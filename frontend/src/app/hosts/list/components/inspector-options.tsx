import * as m from 'motion/react-m';
import { useMemo, useState } from 'react';
import { Option } from '@/app/hosts/directives/components/option';
import { controlFor } from '@/app/hosts/directives/controls';
import type { useEditHost } from '@/app/hosts/edit/use-edit-host';
import type { HostBlock } from '@/app/hosts/types';
import { useLocalize } from '@/core/providers';
import { press } from '@/core/motion';

interface Props {
    editor: ReturnType<typeof useEditHost>;
    block: HostBlock;
}

export function InspectorOptions({ editor, block }: Props) {
    const { t } = useLocalize();

    const {
        additional: { form, rows },
        trigger,
        open,
        opening,
        inspecting,
        needsReload,
    } = editor;

    const [shown, show] = useState<string[]>([]);

    const projected = useMemo(() => new Map(block.directives?.map((item) => [item.line - block.line, item])), [block]);

    function reveal(id: string) {
        if (!editor.additional.loaded) editor.inspect();

        show([...shown, id]);
    }

    return (
        <>
            <div className="section-heading">
                <h3>{t('editor.additional')}</h3>
                <m.button
                    ref={trigger}
                    type="button"
                    aria-haspopup="dialog"
                    disabled={inspecting || needsReload}
                    onClick={open}
                    {...press}
                >
                    {t(opening ? 'editor.loading' : 'editor.all')}
                </m.button>
            </div>
            {rows.length > 0 && (
                <div className="card settings">
                    {rows.map(({ index, label, key, locked, value }) => {
                        const id = `${key}:${index}`;
                        const item = projected.get(index);

                        const visible =
                            value !== null &&
                            (editor.additional.enteredInSheet(key, value) ||
                                controlFor(key, value) !== 'text' ||
                                (item?.name.toLowerCase() === key && item.value === value));

                        if (!visible && !(shown.includes(id) && editor.additional.loaded))
                            return (
                                <div className="declaration" key={index}>
                                    <span>{label}</span>
                                    <m.button
                                        type="button"
                                        aria-label={t('editor.show', { name: label })}
                                        onClick={() => reveal(id)}
                                        {...press}
                                    >
                                        {t('editor.hidden')}
                                    </m.button>
                                </div>
                            );

                        return (
                            <form.AppField key={index} name={`line${index}`}>
                                {() => <Option keyword={key} label={label} locked={locked} />}
                            </form.AppField>
                        );
                    })}
                </div>
            )}
        </>
    );
}
