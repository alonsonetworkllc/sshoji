import { StickyNote } from 'lucide-react';
import { Entry } from '@/app/workspace/organize/components/entry';
import type { Controls } from '@/app/workspace/organize/use-organize';
import type { Machine } from '@/app/workspace/types';
import { useLocalize } from '@/core/providers';

interface Props {
    machine: Machine;
    controls: Controls;
}

export function Annotations({ machine, controls }: Props) {
    const { t } = useLocalize();

    return (
        <>
            <div className="note-heading">
                <StickyNote aria-hidden="true" />
                {t('organize.annotations')} · {machine.annotations.length}
            </div>
            <Entry
                kind="annotation"
                controls={controls}
                label={t('organize.newNote')}
                button={t('organize.addNote')}
                submit={(text) => ({ type: 'save_annotation', id: machine.id, number: null, text })}
            />
            {machine.annotations.map(({ number, text }) => (
                <Entry
                    key={number}
                    kind="annotation"
                    controls={controls}
                    value={text}
                    label={t('organize.annotation', { number })}
                    button={t('organize.saveNote')}
                    submit={(text) => ({ type: 'save_annotation', id: machine.id, number, text })}
                    remove={{ type: 'delete_annotation', id: machine.id, number }}
                />
            ))}
        </>
    );
}
