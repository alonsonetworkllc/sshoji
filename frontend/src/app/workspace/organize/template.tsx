import { Field, FieldError } from '@ui-sdk/react/field';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import * as m from 'motion/react-m';
import { choices, MachineIcon } from '@/app/workspace/organize/icon';
import {
    useDetails,
    useEntry,
    useOrganize,
    type Controls,
    type OrganizeProps,
} from '@/app/workspace/organize/use-organize';
import type { Group, Machine, WorkspaceAction } from '@/app/workspace/types';
import { useBoundField } from '@/components/ui/field/use-bound-field';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import './style.scss';

function EntryField({ label, targets }: { label: string; targets?: Machine[] }) {
    const { field, error } = useBoundField();
    const { t } = useLocalize();
    const props = { value: field.state.value, onBlur: field.handleBlur, 'aria-invalid': Boolean(error) };
    return (
        <Field className="field" name={field.name} invalid={Boolean(error)}>
            <label>
                {label}
                {targets ? (
                    <select {...props} onChange={(event) => field.handleChange(event.target.value)}>
                        <option value="">{t('organize.choose')}</option>
                        {targets.map((target) => (
                            <option key={target.id} value={target.id}>
                                {target.alias} · {target.file}
                            </option>
                        ))}
                    </select>
                ) : (
                    <textarea {...props} rows={3} onChange={(event) => field.handleChange(event.target.value)} />
                )}
            </label>
            {error && (
                <FieldError match role="alert">
                    {error}
                </FieldError>
            )}
        </Field>
    );
}

interface DetailsProps {
    machine: Machine;
    groups: Group[];
    controls: Controls;
}

function Details({ machine, groups, controls }: DetailsProps) {
    const { t } = useLocalize();
    const form = useDetails(machine, controls.save);
    return (
        <form.AppForm>
            <form.Form>
                <form.AppField name="description">
                    {() => <EntryField label={t('organize.description')} />}
                </form.AppField>
                <form.AppField name="icon">
                    {(field) => (
                        <fieldset className="choices">
                            <legend>{t('organize.icon')}</legend>
                            {choices.map((name) => (
                                <label key={name}>
                                    <input
                                        type="radio"
                                        name="icon"
                                        checked={field.state.value === name}
                                        onChange={() => field.handleChange(name)}
                                    />
                                    <MachineIcon name={name} />
                                    {name ? t(`organize.icons.${name}`) : t('organize.none')}
                                </label>
                            ))}
                        </fieldset>
                    )}
                </form.AppField>
                <form.AppField name="groups">
                    {(field) => (
                        <fieldset className="choices">
                            <legend>{t('organize.groups')}</legend>
                            {!groups.length && <p>{t('organize.noGroups')}</p>}
                            {groups.map(({ id, name }) => (
                                <label key={id}>
                                    <input
                                        type="checkbox"
                                        checked={field.state.value.includes(id)}
                                        onChange={(event) =>
                                            field.handleChange(
                                                event.target.checked
                                                    ? [...field.state.value, id]
                                                    : field.state.value.filter((value) => value !== id),
                                            )
                                        }
                                    />
                                    {name}
                                </label>
                            ))}
                        </fieldset>
                    )}
                </form.AppField>
                <footer>
                    <m.button className="primary" type="submit" {...press}>
                        <Save aria-hidden="true" />
                        {t('organize.details')}
                    </m.button>
                </footer>
            </form.Form>
        </form.AppForm>
    );
}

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

function Entry({ controls, kind, label, button, value = '', targets, submit, remove }: EntryProps) {
    const { t } = useLocalize();
    const form = useEntry(kind, value, submit, controls.save);
    const key = remove?.type === 'delete_annotation' ? String(remove.number) : remove?.id;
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
                                className="primary"
                                onClick={() => controls.save(remove)}
                                {...press}
                            >
                                {t('organize.confirm')}
                            </m.button>
                        </>
                    ) : (
                        <>
                            {key && (
                                <m.button type="button" onClick={() => controls.confirm(key)} {...press}>
                                    <Trash2 aria-hidden="true" />
                                    {t(kind === 'group' ? 'organize.deleteGroup' : 'organize.deleteNote')}
                                </m.button>
                            )}
                            <m.button type="submit" className={remove ? undefined : 'primary'} {...press}>
                                {button}
                            </m.button>
                        </>
                    )}
                </footer>
            </form.Form>
        </form.AppForm>
    );
}

function Detached({ machine, controls, groups, targets }: DetailsProps & { targets: Machine[] }) {
    const { t } = useLocalize();
    return (
        <article>
            <h3>
                <MachineIcon name={machine.icon} /> {machine.alias}
            </h3>
            <code dir="ltr">{machine.file}</code>
            <p>{machine.description}</p>
            <p>
                {groups
                    .filter(({ id }) => machine.groups.includes(id))
                    .map(({ name }) => name)
                    .join(', ')}
            </p>
            {machine.annotations.map((note) => (
                <p key={note.number}>{note.text}</p>
            ))}
            {targets.length ? (
                <Entry
                    controls={controls}
                    kind="target"
                    label={t('organize.target')}
                    button={t('organize.reassign')}
                    targets={targets}
                    submit={(target) => ({ type: 'reassign_machine', id: machine.id, target })}
                />
            ) : (
                <p>{t('organize.noTargets')}</p>
            )}
        </article>
    );
}

export function Organize(props: OrganizeProps) {
    const {
        machine,
        workspace: { groups },
        onClose,
    } = props;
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
                        <h2>{t('organize.annotations')}</h2>
                        <Entry
                            kind="annotation"
                            controls={controls}
                            label={t('organize.newNote')}
                            button={t('organize.addNote')}
                            submit={(text) => ({ type: 'save_annotation', id: machine.id, number: null, text })}
                        />
                        {machine.annotations.map(({ number, text }) => (
                            <Entry
                                key={number}
                                kind="annotation"
                                controls={controls}
                                value={text}
                                label={t('organize.annotation', { number })}
                                button={t('organize.saveNote')}
                                submit={(text) => ({ type: 'save_annotation', id: machine.id, number, text })}
                                remove={{ type: 'delete_annotation', id: machine.id, number }}
                            />
                        ))}
                    </>
                ) : (
                    <>
                        <Entry
                            kind="group"
                            controls={controls}
                            label={t('organize.newGroup')}
                            button={t('organize.create')}
                            submit={(name) => ({ type: 'save_group', id: null, name })}
                        />
                        {groups.map(({ id, name }) => (
                            <Entry
                                key={id}
                                kind="group"
                                controls={controls}
                                value={name}
                                label={t('organize.group')}
                                button={t('organize.rename')}
                                submit={(name) => ({ type: 'save_group', id, name })}
                                remove={{ type: 'delete_group', id }}
                            />
                        ))}
                        {detached.length > 0 && (
                            <>
                                <h2>{t('organize.detached')}</h2>
                                <p>{t('organize.explain')}</p>
                            </>
                        )}
                        {detached.map((item) => (
                            <Detached
                                key={`${item.id}:${targets.length}`}
                                machine={item}
                                groups={groups}
                                controls={controls}
                                targets={targets}
                            />
                        ))}
                    </>
                )}
            </fieldset>
        </section>
    );
}
