import { ForwardRoute } from '@/app/connections/forwards/components/forward-route';
import { RemoveForward } from '@/app/connections/forwards/components/remove-forward';
import { Entry } from '@/app/workspace/organize/components/entry';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import type { Controls } from '@/app/workspace/organize/use-organize';
import type { Group, Machine } from '@/app/workspace/types';
import { useLocalize } from '@/core/providers';

interface Props {
    machine: Machine;
    groups: Group[];
    controls: Controls;
    targets: Machine[];
}

export function Detached({ machine, controls, groups, targets }: Props) {
    const { t } = useLocalize();

    return (
        <article>
            <h3>
                <MachineIcon name={machine.icon} /> {machine.alias}
            </h3>
            <code dir="ltr">{machine.file}</code>
            <p>{machine.description}</p>
            <p>
                {groups
                    .filter(({ id }) => machine.groups.includes(id))
                    .map(({ name }) => name)
                    .join(', ')}
            </p>
            {machine.annotations.map((note) => (
                <p key={note.number}>{note.text}</p>
            ))}
            {machine.forwards.map((forward) => (
                <div key={forward.listenPort} className="forward">
                    <ForwardRoute forward={forward} />
                    <RemoveForward id={machine.id} listenPort={forward.listenPort} save={controls.save} />
                </div>
            ))}
            {targets.length ? (
                <Entry
                    controls={controls}
                    kind="target"
                    label={t('organize.target')}
                    button={t('organize.reassign')}
                    targets={targets}
                    submit={(target) => ({ type: 'reassign_machine', id: machine.id, target })}
                />
            ) : (
                <p>{t('organize.noTargets')}</p>
            )}
        </article>
    );
}
