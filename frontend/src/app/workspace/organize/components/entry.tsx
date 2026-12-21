import { Plus } from 'lucide-react';
import * as m from 'motion/react-m';
import { EntryField } from '@/app/workspace/organize/components/entry-field';
import { useEntry } from '@/app/workspace/organize/use-entry';
import type { Controls } from '@/app/workspace/organize/use-organize';
import type { Machine, WorkspaceAction } from '@/app/workspace/types';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

interface EntryProps {
    controls: Controls;
    kind: 'group' | 'annotation' | 'target';
    label: string;
    button: string;
    value?: string;
    targets?: Machine[];
    submit: (text: string) => WorkspaceAction;
    remove?: Extract<WorkspaceAction, { type: 'delete_group' | 'delete_annotation' }>;
}

export function Entry({ controls, kind, label, button, value = '', targets, submit, remove }: EntryProps) {
    const { t } = useLocalize();
    const form = useEntry(kind, value, submit, controls.save);
    const key = remove?.type === 'delete_annotation' ? String(remove.number) : remove?.id;
    const subject = remove?.type === 'delete_annotation' ? `#${remove.number}` : value;
    const deleteLabel = remove && t(kind === 'group' ? 'organize.deleteGroup' : 'organize.deleteNote');

    return (
        <form.AppForm>
            <form.Form>
                <form.AppField name="text">
                    {(field) =>
                        kind === 'group' ? (
                            <field.TextField label={label} required />
                        ) : (
                            <EntryField label={label} targets={targets} />
                        )
                    }
                </form.AppField>
                <footer>
                    {remove && key && controls.confirmation === key ? (
                        <>
                            {kind === 'group' && <p>{t('organize.remove')}</p>}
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
                            {key && (
                                <m.button
                                    type="button"
                                    className="delete"
                                    aria-label={`${deleteLabel}: ${subject}`}
                                    onClick={() => controls.confirm(key)}
                                    {...press}
                                >
                                    {deleteLabel}
                                </m.button>
                            )}
                            <m.button
                                type="submit"
                                className={remove ? undefined : 'primary'}
                                aria-label={remove ? `${button}: ${subject}` : undefined}
                                {...press}
                            >
                                {!remove && kind !== 'target' && <Plus aria-hidden="true" />}
                                {button}
                            </m.button>
                        </>
                    )}
                </footer>
            </form.Form>
        </form.AppForm>
    );
}
