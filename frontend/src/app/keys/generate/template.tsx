import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import * as m from 'motion/react-m';
import type { RefObject } from 'react';
import { SwitchField } from '@/components/ui/field/switch';
import { SegmentedField } from '@/components/ui/field/segments';
import { FormActions } from '@/components/ui/field/actions';
import { HelpPopover } from '@/components/ui/popover/help';
import { press } from '@/core/motion';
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

    const { form, pair, error, pending, unencrypted, algorithm, format, chooseAlgorithm, toggle, cancel } = useGenerate(
        refreshKeys,
        close,
    );

    return (
        <Dialog
            open
            container={document.body}
            onOpenChange={(open) => {
                if (!open) cancel();
            }}
            dismissible={!pending}
            closeOnOutsidePress={false}
        >
            <DialogBackdrop />
            <DialogContent
                inline={!('showPopover' in HTMLElement.prototype)}
                initialFocus="input"
                finalFocus={() => trigger.current}
                aria-busy={pending}
                className="generation action-dialog"
            >
                <DialogTitle>{t(pair ? 'keys.generation.success' : 'keys.generation.title')}</DialogTitle>
                {pair ? (
                    <>
                        <dl role="status" className="form-body">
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
                        <FormActions>
                            <m.button type="button" className="primary" onClick={cancel} {...press}>
                                {t('keys.generation.done')}
                            </m.button>
                        </FormActions>
                    </>
                ) : (
                    <form.AppForm>
                        <form.Form>
                            <div className="form-body">
                                <fieldset className="form-fields" disabled={pending}>
                                    <form.AppField name="name">
                                        {(field) => <field.TextField label={t('keys.generation.name')} required />}
                                    </form.AppField>
                                    <form.AppField name="comment">
                                        {(field) => <field.TextField label={t('keys.generation.comment')} />}
                                    </form.AppField>
                                    <form.AppField name="algorithm">
                                        {() => (
                                            <SegmentedField
                                                label={t('keys.generation.algorithm')}
                                                onChange={chooseAlgorithm}
                                                options={[
                                                    { value: 'ed25519', label: 'Ed25519' },
                                                    { value: 'rsa', label: 'RSA' },
                                                    { value: 'ecdsa', label: 'ECDSA' },
                                                ]}
                                            />
                                        )}
                                    </form.AppField>
                                    <div className="generation-options">
                                        <form.AppField name="format">
                                            {() => (
                                                <SegmentedField
                                                    label={t('keys.generation.format')}
                                                    options={[
                                                        { value: 'openssh', label: 'OpenSSH' },
                                                        {
                                                            value: 'pem',
                                                            label: 'PEM',
                                                            disabled: algorithm === 'ed25519',
                                                        },
                                                    ]}
                                                />
                                            )}
                                        </form.AppField>
                                        <HelpPopover label={t('keyList.algorithmInfo')}>
                                            {algorithm === 'ed25519' && t('keys.generation.ed25519Info')}
                                            {algorithm === 'rsa' && t('keys.generation.rsaInfo')}
                                            {algorithm === 'ecdsa' && t('keys.generation.ecdsaInfo')}{' '}
                                            {t(
                                                format === 'pem'
                                                    ? 'keys.generation.pemInfo'
                                                    : 'keys.generation.opensshInfo',
                                            )}
                                        </HelpPopover>
                                    </div>
                                    <form.AppField name="allowEmpty">
                                        {() => (
                                            <SwitchField
                                                label={t('keys.generation.protect')}
                                                inverted
                                                onChange={toggle}
                                            />
                                        )}
                                    </form.AppField>
                                    {unencrypted && <p className="warning">{t('keys.generation.warning')}</p>}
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
                                </fieldset>
                            </div>
                            <FormActions>
                                {error && (
                                    <p className="warning" role="alert">
                                        {t(error)}
                                    </p>
                                )}
                                <m.button type="button" disabled={pending} onClick={cancel} {...press}>
                                    {t('keys.cancelImport')}
                                </m.button>
                                <m.button type="submit" className="primary" disabled={pending} {...press}>
                                    {t(pending ? 'keys.generation.pending' : 'keys.generate')}
                                </m.button>
                            </FormActions>
                        </form.Form>
                    </form.AppForm>
                )}
            </DialogContent>
        </Dialog>
    );
}
