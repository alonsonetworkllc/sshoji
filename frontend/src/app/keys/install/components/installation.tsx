import * as m from 'motion/react-m';
import type { InstallTarget } from '@/app/keys/install/types';
import { useInstall } from '@/app/keys/install/use-install';
import { ActionDialog } from '@/components/templates/action-dialog/action-dialog';
import { FormActions } from '@/components/ui/field/actions';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { Problem } from './problem';
import { Review } from './review';
import { UserChoice } from './user-choice';

interface Props {
    target: InstallTarget;
    host: string;
    identities: string[];
    close: () => void;
}

export function Installation({ target, host, identities, close }: Props) {
    const { t } = useLocalize();
    const { step, identity, accounts, user, review, refusal, problem, open, choose, install } = useInstall(target);

    if (step === 'users')
        return (
            <UserChoice
                host={host}
                path={target.path}
                accounts={accounts}
                error={refusal && t(`keyInstall.errors.${refusal}`)}
                close={close}
                choose={choose}
            />
        );

    const reviewing = step === 'review' || step === 'installing';

    return (
        <ActionDialog
            className="key-install"
            title={t(reviewing && !review?.installed ? 'keyInstall.review' : 'keyInstall.title')}
            subtitle={target.path}
            busy={step === 'installing'}
            close={close}
        >
            {(step === 'opening' || step === 'checking') && (
                <>
                    <p role="status">
                        {step === 'checking' ? t('keyInstall.checking', { user }) : t('keyInstall.opening', { host })}
                    </p>
                    <FormActions>
                        <m.button type="button" onClick={close} {...press}>
                            {t('app.cancel')}
                        </m.button>
                    </FormActions>
                </>
            )}
            {step === 'problem' && problem && (
                <Problem problem={problem} identity={identity} identities={identities} close={close} open={open} />
            )}
            {(reviewing || step === 'done') && review && (
                <Review
                    review={review}
                    installing={step === 'installing'}
                    done={step === 'done'}
                    close={close}
                    install={install}
                />
            )}
        </ActionDialog>
    );
}
