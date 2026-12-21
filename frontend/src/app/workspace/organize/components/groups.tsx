import { Detached } from '@/app/workspace/organize/components/detached';
import { Entry } from '@/app/workspace/organize/components/entry';
import type { Controls } from '@/app/workspace/organize/use-organize';
import type { Group, Machine } from '@/app/workspace/types';
import { useLocalize } from '@/core/providers';

interface Props {
    groups: Group[];
    controls: Controls;
    detached: Machine[];
    targets: Machine[];
}

export function Groups({ groups, controls, detached, targets }: Props) {
    const { t } = useLocalize();

    return (
        <>
            <section className="groups">
                <h2>{t('organize.groups')}</h2>
                <Entry
                    kind="group"
                    controls={controls}
                    label={t('organize.newGroup')}
                    button={t('organize.create')}
                    submit={(name) => ({ type: 'save_group', id: null, name })}
                />
                {groups.map(({ id, name }) => (
                    <Entry
                        key={id}
                        kind="group"
                        controls={controls}
                        value={name}
                        label={t('organize.group')}
                        button={t('organize.rename')}
                        submit={(name) => ({ type: 'save_group', id, name })}
                        remove={{ type: 'delete_group', id }}
                    />
                ))}
            </section>
            {detached.length > 0 && (
                <section className="detached">
                    <h2>{t('organize.detached')}</h2>
                    <p>{t('organize.explain')}</p>
                    {detached.map((item) => (
                        <Detached
                            key={`${item.id}:${targets.length}`}
                            machine={item}
                            groups={groups}
                            controls={controls}
                            targets={targets}
                        />
                    ))}
                </section>
            )}
        </>
    );
}
