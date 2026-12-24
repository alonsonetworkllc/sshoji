import type { MouseEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '@tanstack/react-form';
import * as m from 'motion/react-m';
import { EntryField } from '@/app/workspace/organize/components/entry-field';
import { useEntry } from '@/app/workspace/organize/use-entry';
import { useDraft, type Controls } from '@/app/workspace/organize/use-organize';
import type { Machine, WorkspaceAction } from '@/app/workspace/types';
import { FormActions } from '@/components/ui/field/actions';
import { InlineActions } from '@/components/ui/field/inline-actions';
import { ShortcutButton } from '@/components/ui/shortcut/shortcut-button';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface EntryProps {
    controls: Controls;
    kind: 'annotation' | 'target';
    label: string;
    button: string;
    value?: string;
    targets?: Machine[];
    submit: (text: string) => WorkspaceAction;
    remove?: Extract<WorkspaceAction, { type: 'delete_annotation' }>;
}

export function Entry({ controls, kind, label, button, value = '', targets, submit, remove }: EntryProps) {
    const { t } = useLocalize();
    const form = useEntry(kind, value, submit, controls.save);
    const key = remove && String(remove.number);
    const subject = remove && `#${remove.number}`;
    const deleteLabel = t('organize.deleteNote');
    const dirty = useStore(form.store, (state) => state.values.text !== value);
    const blank = useStore(form.store, (state) => !state.values.text.trim());
    const confirming = remove && controls.confirmation === key;

    useDraft(dirty && kind === 'annotation', controls.trackDraft);

    // Keep focus in this note, so a second Escape cannot reach another draft.
    function keep(event: MouseEvent<HTMLButtonElement>) {
        event.currentTarget.form?.querySelector('textarea')?.focus();
        controls.cancel();
    }

    return (
        <form.AppForm>
            <form.Form>
                <form.AppField name="text">{() => <EntryField label={label} targets={targets} />}</form.AppField>
                {dirty && !targets && !confirming && (
                    <InlineActions
                        cancel={t('organize.cancel')}
                        save={button}
                        subject={subject}
                        canSave={!blank}
                        onCancel={() => form.reset()}
                    />
                )}
                {(confirming || targets || (remove && !dirty)) && (
                    <FormActions>
                        {confirming ? (
                            <>
                                <ShortcutButton shortcut="cancel" type="button" autoFocus onClick={keep}>
                                    {t('organize.cancel')}
                                </ShortcutButton>
                                <m.button
                                    type="button"
                                    className="confirm"
                                    aria-label={`${t('organize.confirm')}: ${subject}`}
                                    onClick={() => controls.save(remove)}
                                    {...press}
                                >
                                    {t('organize.confirm')}
                                </m.button>
                            </>
                        ) : (
                            <>
                                {key && (
                                    <m.button
                                        type="button"
                                        className="delete"
                                        aria-label={`${deleteLabel}: ${subject}`}
                                        onClick={() => controls.confirm(key)}
                                        {...press}
                                    >
                                        <Trash2 aria-hidden="true" />
                                    </m.button>
                                )}
                                {targets && (
                                    <m.button type="submit" className="primary" {...press}>
                                        {button}
                                    </m.button>
                                )}
                            </>
                        )}
                    </FormActions>
                )}
            </form.Form>
        </form.AppForm>
    );
}
