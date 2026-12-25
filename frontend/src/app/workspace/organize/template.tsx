import { Check, ChevronLeft, Info } from 'lucide-react';
import * as m from 'motion/react-m';
import { Annotations } from '@/app/workspace/organize/components/annotations';
import { Details } from '@/app/workspace/organize/components/details';
import { Detached } from '@/app/workspace/organize/components/detached';
import { useOrganize, type OrganizeProps } from '@/app/workspace/organize/use-organize';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './style.scss';
import './metadata.scss';

export function Organize(props: OrganizeProps) {
    const { machine, workspace, disabled } = props;
    const { groups } = workspace;
    const { t } = useLocalize();
    const { heading, changed, error, saving, saved, controls, detached, targets } = useOrganize(props);

    const status = (
        <>
            {(saving || saved) && (
                <small role="status">
                    {saved && <Check aria-hidden="true" />}
                    {t(saving ? 'organize.saving' : 'organize.saved')}
                </small>
            )}
            {error && <small role="alert">{t(`organize.errors.${error}`)}</small>}
        </>
    );

    if (machine) {
        return (
            <section className="metadata" aria-label={`${t('hosts.details')}: ${machine.alias}`}>
                <h3>
                    {props.showAlias ? machine.alias : t('hosts.details')} {status}
                </h3>
                <fieldset className="card" disabled={disabled || saving} onChange={changed}>
                    <Details
                        key={`${machine.icon}:${machine.color ?? ''}`}
                        machine={machine}
                        groups={groups}
                        controls={controls}
                    />
                    <Annotations machine={machine} controls={controls} />
                </fieldset>
            </section>
        );
    }

    return (
        <section className="organize">
            <header data-tauri-drag-region="">
                <m.button type="button" disabled={saving} onClick={props.onClose} {...press}>
                    <ChevronLeft aria-hidden="true" />
                    {t('organize.back')}
                </m.button>
                <div className="identity">
                    <h1 tabIndex={-1} ref={heading}>
                        {t('organize.detached')}
                    </h1>
                </div>
                {status}
            </header>
            <div className="settings">
                <p className="local">
                    <Info aria-hidden="true" />
                    {t('organize.local')}
                </p>
                <fieldset disabled={saving} onChange={changed}>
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
                </fieldset>
            </div>
        </section>
    );
}
