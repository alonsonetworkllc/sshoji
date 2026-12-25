import { Server } from 'lucide-react';
import { useState } from 'react';
import { AppearanceDialog } from '@/app/workspace/organize/components/appearance-dialog';
import { AppearanceButton } from '@/app/workspace/organize/components/appearance-button';
import { MachineIcon } from '@/app/workspace/organize/components/icon';
import type { Machine } from '@/app/workspace/types';
import { PickerDialog } from '@/components/templates/picker-dialog/picker-dialog';
import { useLocalize } from '@/core/providers';
import type { Organization } from '../use-organization';

interface Props {
    machines: Machine[];
    organization: Organization;
    disabled: boolean;
}

export function HostSymbol({ machines, organization, disabled }: Props) {
    const [target, setTarget] = useState<string>();
    const { t } = useLocalize();
    const machine = machines[0];
    const selected = machines.find((item) => item.id === target);

    function open() {
        setTarget(machines.length === 1 ? machine.id : '');
    }

    function close() {
        setTarget(undefined);
    }

    return (
        <>
            <AppearanceButton
                icon={machine.icon}
                color={machine.color}
                fallback={Server}
                disabled={disabled}
                open={open}
            />
            {target === '' && (
                <PickerDialog
                    title={t('organize.appearance')}
                    searchLabel={t('hosts.search')}
                    empty={t('hosts.noResults')}
                    items={machines.map(({ id, alias, icon }) => ({
                        id,
                        label: alias,
                        icon: <MachineIcon name={icon} fallback={Server} />,
                    }))}
                    onSelect={setTarget}
                    close={close}
                />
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
