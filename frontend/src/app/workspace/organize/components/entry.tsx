import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '@tanstack/react-form';
import * as m from 'motion/react-m';
import { EntryField } from '@/app/workspace/organize/components/entry-field';
import { useEntry } from '@/app/workspace/organize/use-entry';
import { useDraft, type Controls } from '@/app/workspace/organize/use-organize';
import type { Machine, WorkspaceAction } from '@/app/workspace/types';
import { FormActions } from '@/components/ui/field/actions';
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

    useDraft(dirty && kind === 'annotation', controls.trackDraft);

    return (
        <form.AppForm>
            <form.Form>
                <form.AppField name="text">{() => <EntryField label={label} targets={targets} />}</form.AppField>
                {(dirty || remove || targets) && (
                    <FormActions>
                        {remove && key && controls.confirmation === key ? (
                            <>
                                <m.button type="button" onClick={controls.cancel} {...press}>
                                    {t('organize.cancel')}
                                </m.button>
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
                                {key && !dirty && (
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
                                {dirty && !targets && (
                                    <button type="button" onClick={() => form.reset()}>
                                        {t('organize.cancel')}
                                    </button>
                                )}
                                {(dirty || targets) && (
                                    <m.button
                                        type="submit"
                                        className={remove ? undefined : 'primary'}
                                        aria-label={remove ? `${button}: ${subject}` : undefined}
                                        {...press}
                                    >
                                        {!remove && kind !== 'target' && <Plus aria-hidden="true" />}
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
