import { Server } from 'lucide-react';
import { useState } from 'react';
import { AppearanceDialog } from '@/app/workspace/organize/components/appearance-dialog';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import type { Machine } from '@/app/workspace/types';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
import { Hint } from '@/components/ui/tooltip/hint';
import { useLocalize } from '@/core/providers';
import type { Organization } from '../use-organization';

interface Props {
    machines: Machine[];
    organization: Organization;
    disabled: boolean;
}

export function HostSymbol({ machines, organization, disabled }: Props) {
    const [target, setTarget] = useState<string>();
    const [query, setQuery] = useState('');
    const { t } = useLocalize();
    const label = t('organize.appearance');
    const machine = machines[0];
    const selected = machines.find((item) => item.id === target);

    function open() {
        if (disabled) return;

        setTarget(machines.length === 1 ? machine.id : '');
    }

    function close() {
        setTarget(undefined);
        setQuery('');
    }

    return (
        <>
            <Hint text={label}>
                <button
                    type="button"
                    className={`symbol group-icon ${machine.color ?? ''}`}
                    disabled={disabled}
                    aria-label={label}
                    aria-haspopup="dialog"
                    onDoubleClick={open}
                    onClick={(event) => {
                        if (event.detail === 0) open();
                    }}
                    onContextMenu={(event) => {
                        event.preventDefault();
                        open();
                    }}
                >
                    {machine.icon ? <MachineIcon name={machine.icon} /> : <Server aria-hidden="true" />}
                </button>
            </Hint>
            {target === '' && (
                <PickerDialog
                    title={label}
                    searchLabel={t('hosts.search')}
                    query={query}
                    onQueryChange={setQuery}
                    close={close}
                    actions={
                        <button type="button" onClick={close}>
                            {t('organize.cancel')}
                        </button>
                    }
                >
                    {machines
                        .filter(({ alias }) => alias.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
                        .map(({ alias, id }) => (
                            <button key={id} type="button" onClick={() => setTarget(id)}>
                                {alias}
                            </button>
                        ))}
                </PickerDialog>
            )}
            {selected && (
                <AppearanceDialog
                    alias={machines.length > 1 ? selected.alias : undefined}
                    icon={selected.icon}
                    color={selected.color}
                    close={close}
                    apply={(icon, color) => {
                        const { id, description, groups } = selected;

                        organization.change({ type: 'update_machine', id, description, groups, icon, color }, close);
                    }}
                    saving={organization.saving}
                    error={organization.error}
                />
            )}
        </>
    );
}
