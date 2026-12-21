import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { useIsPresent } from 'motion/react';
import * as m from 'motion/react-m';
import type { RefObject } from 'react';
import { fadeIn, press, riseIn } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import { useGenerate } from './use-generate';
import './style.scss';

interface Props {
    trigger: RefObject<HTMLButtonElement | null>;
    refreshKeys: () => void;
    close: () => void;
}

export function GenerateKey({ trigger, refreshKeys, close }: Props) {
    const { t } = useLocalize();
    const present = useIsPresent();
    const { form, pair, error, pending, unencrypted, toggle, cancel } = useGenerate(refreshKeys, close);

    return (
        <Dialog
            open={present}
            container={document.body}
            onOpenChange={(open) => {
                if (!open && present) cancel();
            }}
            dismissible={!pending}
            closeOnOutsidePress={false}
        >
            <DialogBackdrop className="generation-shade" render={<m.div {...fadeIn} exit={fadeIn.initial} />} />
            <DialogContent
                inline={!('showPopover' in HTMLElement.prototype)}
                initialFocus="input"
                finalFocus={() => trigger.current}
                inert={!present}
                aria-hidden={!present}
                aria-busy={pending}
                className="generation"
                render={<m.div {...riseIn} exit={riseIn.initial} />}
            >
                <DialogTitle>{t(pair ? 'keys.generation.success' : 'keys.generation.title')}</DialogTitle>
                {pair ? (
                    <>
                        <dl role="status">
                            <dt>{t('keys.private')}</dt>
                            <dd>
                                <bdi>{pair.path}</bdi>
                            </dd>
                            <dt>{t('keys.public')}</dt>
                            <dd>
                                <bdi>{pair.publicPath}</bdi>
                            </dd>
                            <dt>{t('keys.fingerprint')}</dt>
                            <dd>{pair.fingerprint}</dd>
                        </dl>
                        <footer>
                            <m.button type="button" className="primary" onClick={cancel} {...press}>
                                {t('keys.generation.done')}
                            </m.button>
                        </footer>
                    </>
                ) : (
                    <form.AppForm>
                        <form.Form>
                            <fieldset disabled={pending}>
                                <form.AppField name="name">
                                    {(field) => <field.TextField label={t('keys.generation.name')} required />}
                                </form.AppField>
                                <form.AppField name="comment">
                                    {(field) => <field.TextField label={t('keys.generation.comment')} />}
                                </form.AppField>
                                {!unencrypted && (
                                    <>
                                        <form.AppField name="passphrase">
                                            {(field) => (
                                                <field.TextField
                                                    label={t('keys.generation.passphrase')}
                                                    type="password"
                                                    required
                                                />
                                            )}
                                        </form.AppField>
                                        <form.AppField name="confirmation">
                                            {(field) => (
                                                <field.TextField
                                                    label={t('keys.generation.confirm')}
                                                    type="password"
                                                    required
                                                />
                                            )}
                                        </form.AppField>
                                    </>
                                )}
                                <form.AppField name="allowEmpty">
                                    {(field) => (
                                        <label className="consent">
                                            <input
                                                type="checkbox"
                                                checked={field.state.value}
                                                onChange={(event) => toggle(event.target.checked)}
                                            />
                                            {t('keys.generation.allowEmpty')}
                                        </label>
                                    )}
                                </form.AppField>
                            </fieldset>
                            {error && <p role="alert">{t(error)}</p>}
                            <footer>
                                <m.button type="button" disabled={pending} onClick={cancel} {...press}>
                                    {t('keys.cancelImport')}
                                </m.button>
                                <m.button type="submit" className="primary" disabled={pending} {...press}>
                                    {t(pending ? 'keys.generation.pending' : 'keys.generate')}
                                </m.button>
                            </footer>
                        </form.Form>
                    </form.AppForm>
                )}
            </DialogContent>
        </Dialog>
    );
}
