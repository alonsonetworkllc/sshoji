import { Tabs } from '@ui-sdk/react/tabs';
import { Check } from 'lucide-react';
import * as m from 'motion/react-m';
import { DirectiveFields } from '@/app/hosts/directives/components/fields';
import { DirectiveHeader } from '@/app/hosts/directives/components/header';
import { DirectiveSource } from '@/app/hosts/directives/components/source';
import { useDirectives, type DirectiveProps } from '@/app/hosts/directives/use-directives';
import { Modal } from '@/components/ui/dialog/modal';
import { FormActions } from '@/components/ui/field/actions';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './style.scss';

/** Edit one Host declaration without writing the configuration file. */
export function DirectiveModal(props: DirectiveProps) {
    const { t } = useLocalize();
    const { busy, error, onReload, onCancel } = props;

    const { form, present, edit, changeView, apply, ...options } = useDirectives(props);

    return (
        <Modal
            className="directives"
            busy={busy}
            close={onCancel}
            closeOnOutsidePress={false}
            initialFocus=".filter input"
            finalFocus={props.finalFocus}
        >
            <form.AppForm>
                <fieldset disabled={busy}>
                    <Tabs defaultValue="fields" onValueChange={changeView}>
                        <DirectiveHeader />
                        <DirectiveFields form={form} {...options} />
                        <DirectiveSource form={form} edit={edit} />
                    </Tabs>
                </fieldset>
                <FormActions>
                    {error && present && <p role="alert">{error}</p>}
                    <m.button type="button" disabled={busy} onClick={onCancel} {...press}>
                        {t('app.cancel')}
                    </m.button>
                    {onReload ? (
                        <ShortcutButton
                            shortcut="reload"
                            type="button"
                            className="primary"
                            disabled={busy}
                            onClick={onReload}
                        >
                            {t(busy ? 'editor.reloading' : 'editor.reload')}
                        </ShortcutButton>
                    ) : (
                        <ShortcutButton
                            shortcut="save"
                            type="button"
                            className="primary"
                            disabled={busy}
                            onClick={apply}
                        >
                            <Check aria-hidden="true" />
                            {t(busy ? 'directives.applying' : 'directives.apply')}
                        </ShortcutButton>
                    )}
                </FormActions>
            </form.AppForm>
        </Modal>
    );
}
