import * as m from 'motion/react-m';
import type { InstallReview } from '@/app/keys/install/types';
import { FormActions } from '@/components/ui/field/actions';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface Props {
    review: InstallReview;
    installing?: boolean;
    done?: boolean;
    close: () => void;
    install: () => void;
}

export function Review({ review, installing, done, close, install }: Props) {
    const { t } = useLocalize();
    const { server, address, user, file, algorithm, fingerprint, comment, sudo, installed } = review;
    const finished = done || installed;
    let message = t('keyInstall.effect', { user });

    if (installed) message = t('keyInstall.installed', { user, server });

    if (installing) message = t('keyInstall.installing');

    if (done) message = t('keyInstall.done', { file, server });

    const facts = [
        [t('keyInstall.server'), `${server} (${address})`],
        [t('keyInstall.user'), user],
        [t('keyInstall.file'), file],
        [t('keyInstall.type'), algorithm],
        [t('keys.fingerprint'), fingerprint],
        [t('keyInstall.comment'), comment || t('keyInstall.noComment')],
        [t('keyInstall.sudo'), t(sudo ? 'keyInstall.sudoUsed' : 'keyInstall.sudoUnused')],
    ];

    return (
        <>
            <div className="form-body">
                <dl>
                    {facts.map(([name, value]) => (
                        <div key={name}>
                            <dt>{name}</dt>
                            <dd>{value}</dd>
                        </div>
                    ))}
                </dl>
                <p role="status">{message}</p>
            </div>
            <FormActions>
                <m.button type="button" className="cancel" disabled={installing} onClick={close} {...press}>
                    {t(finished ? 'keyInstall.close' : 'app.cancel')}
                </m.button>
                {!finished && (
                    <m.button type="button" className="primary" disabled={installing} onClick={install} {...press}>
                        {t('keyInstall.confirm')}
                    </m.button>
                )}
            </FormActions>
        </>
    );
}
