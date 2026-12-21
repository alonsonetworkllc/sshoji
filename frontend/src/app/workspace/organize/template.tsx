import { Check, ChevronLeft, Info } from 'lucide-react';
import * as m from 'motion/react-m';
import { Annotations } from '@/app/workspace/organize/components/annotations';
import { Details } from '@/app/workspace/organize/components/details';
import { Groups } from '@/app/workspace/organize/components/groups';
import { useOrganize, type OrganizeProps } from '@/app/workspace/organize/use-organize';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './style.scss';

export function Organize(props: OrganizeProps) {
    const { machine, workspace, onClose } = props;
    const { groups } = workspace;
    const { t } = useLocalize();
    const { heading, changed, error, saving, saved, controls, detached, targets } = useOrganize(props);

    return (
        <section className="organize">
            <header>
                <m.button type="button" disabled={saving} onClick={onClose} {...press}>
                    <ChevronLeft aria-hidden="true" />
                    {t('organize.back')}
                </m.button>
                <div className="identity">
                    <h1 tabIndex={-1} ref={heading} title={machine?.alias}>
                        {machine?.alias ?? t('organize.manage')}
                    </h1>
                    {machine && (
                        <code dir="ltr" title={machine.file}>
                            {machine.file}
                        </code>
                    )}
                </div>
                {(saving || saved) && (
                    <p role="status">
                        {saved && <Check aria-hidden="true" />}
                        {t(saving ? 'organize.saving' : 'organize.saved')}
                    </p>
                )}
                {error && <p role="alert">{t(`organize.errors.${error}`)}</p>}
            </header>
            <div className="settings">
                <p className="local">
                    <Info aria-hidden="true" />
                    {t('organize.local')}
                </p>
                <fieldset
                    key={machine?.id}
                    disabled={saving}
                    onChange={changed}
                    className={machine ? 'columns' : undefined}
                >
                    {machine ? (
                        <>
                            <section className="details">
                                <h2>{t('organize.machineDetails')}</h2>
                                <Details machine={machine} groups={groups} controls={controls} />
                            </section>
                            <section className="notes">
                                <Annotations machine={machine} controls={controls} />
                            </section>
                        </>
                    ) : (
                        <Groups groups={groups} controls={controls} detached={detached} targets={targets} />
                    )}
                </fieldset>
            </div>
        </section>
    );
}
