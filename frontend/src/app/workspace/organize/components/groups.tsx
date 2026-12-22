import { Detached } from '@/app/workspace/organize/components/detached';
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
