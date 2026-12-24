import { Dialog, DialogBackdrop, DialogClose, DialogContent } from '@ui-sdk/react/dialog';
import { Tabs } from '@ui-sdk/react/tabs';
import { Check } from 'lucide-react';
import * as m from 'motion/react-m';
import { DirectiveFields } from '@/app/hosts/directives/components/fields';
import { DirectiveHeader } from '@/app/hosts/directives/components/header';
import { DirectiveSource } from '@/app/hosts/directives/components/source';
import { useDirectives, type DirectiveProps } from '@/app/hosts/directives/use-directives';
import { FormActions } from '@/components/ui/field/actions';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { fadeIn, press, riseIn } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './style.scss';

/** Edit one Host declaration without writing the configuration file. */
export function DirectiveModal(props: DirectiveProps) {
    const { t } = useLocalize();
    const { busy, error, onReload } = props;

    const { form, present, edit, changeView, dismiss, apply, ...options } = useDirectives(props);

    return (
        <Dialog
            open={present}
            container={document.body}
            onOpenChange={dismiss}
            dismissible={!busy}
            closeOnOutsidePress={false}
        >
            <DialogBackdrop className="directive-shade" render={<m.div {...fadeIn} exit={fadeIn.initial} />} />
            <DialogContent
                inline={!('showPopover' in HTMLElement.prototype)}
                initialFocus=".filter input"
                finalFocus={props.finalFocus}
                inert={!present}
                aria-hidden={!present}
                className="directives"
                aria-busy={busy}
                render={<m.div {...riseIn} exit={riseIn.initial} />}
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
                        <DialogClose disabled={busy} render={<m.button {...press} />}>
                            {t('directives.cancel')}
                        </DialogClose>
                        {onReload ? (
                            <m.button type="button" className="primary" disabled={busy} onClick={onReload} {...press}>
                                {t(busy ? 'editor.reloading' : 'editor.reload')}
                            </m.button>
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
            </DialogContent>
        </Dialog>
    );
}
