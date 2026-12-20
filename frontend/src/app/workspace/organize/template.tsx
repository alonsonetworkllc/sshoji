import { ArrowLeft } from 'lucide-react';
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
                    <ArrowLeft aria-hidden="true" />
                    {t('organize.back')}
                </m.button>
                <h1 tabIndex={-1} ref={heading}>
                    {machine?.alias ?? t('organize.manage')}
                </h1>
                {machine && <code dir="ltr">{machine.file}</code>}
                <p>{t('organize.local')}</p>
            </header>
            {error && <p role="alert">{t(`organize.errors.${error}`)}</p>}
            {(saving || saved) && <p role="status">{t(saving ? 'organize.saving' : 'organize.saved')}</p>}
            <fieldset key={machine?.id} disabled={saving} onChange={changed}>
                {machine ? (
                    <>
                        <Details machine={machine} groups={groups} controls={controls} />
                        <Annotations machine={machine} controls={controls} />
                    </>
                ) : (
                    <Groups groups={groups} controls={controls} detached={detached} targets={targets} />
                )}
            </fieldset>
        </section>
    );
}
