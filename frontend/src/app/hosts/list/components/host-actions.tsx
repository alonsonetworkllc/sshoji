import { useState } from 'react';
import { KeyRound, SquareTerminal, Star } from 'lucide-react';
import { PingHost } from '@/app/connections/components/ping-host';
import { TestConnection } from '@/app/connections/template';
import { isConcrete } from '@/app/hosts/rules';
import type { HostBlock, HostReport } from '@/app/hosts/types';
import { InstallKey } from '@/app/keys/install/template';
import type { KeyEntry } from '@/app/keys/types';
import type { Machine } from '@/app/workspace/types';
import { IconButton } from '@/components/ui/button/icon-button';
import { useLocalize } from '@/core/providers';
import type { useHostList } from '../use-host-list';

interface Props {
    report: HostReport;
    block: HostBlock;
    machine?: Machine;
    hosts: ReturnType<typeof useHostList>;
    keys?: KeyEntry[];
    disabled: boolean;
}

export function HostActions({ report, block, machine, hosts, keys, disabled }: Props) {
    const { t } = useLocalize();
    const target = { revision: report.revision, row: report.blocks.indexOf(block) };
    const concrete = isConcrete(block);
    const [installing, setInstalling] = useState(false);

    return (
        <div className="actions host-actions">
            {machine && (
                <>
                    <IconButton
                        className="accent"
                        label={t(machine.favorite ? 'organize.unfavorite' : 'organize.favorite')}
                        disabled={disabled}
                        onClick={() =>
                            hosts.organization.change({
                                type: 'set_favorite',
                                id: machine.id,
                                favorite: !machine.favorite,
                            })
                        }
                    >
                        <Star aria-hidden="true" fill={machine.favorite ? 'currentColor' : 'none'} />
                    </IconButton>
                    <IconButton
                        className="accent connect"
                        label={t('connections.connect')}
                        hint={t('connections.connectHint', { alias: machine.alias })}
                        disabled={disabled}
                        onClick={() => hosts.connect(machine)}
                    >
                        <SquareTerminal aria-hidden="true" />
                    </IconButton>
                </>
            )}
            {concrete && !block.readOnly && keys && (
                <IconButton
                    className="accent"
                    label={t('keyInstall.action')}
                    hint={t('keyInstall.actionHint')}
                    disabled={disabled}
                    onClick={() => setInstalling(true)}
                >
                    <KeyRound aria-hidden="true" />
                </IconButton>
            )}
            {concrete && <PingHost {...target} />}
            {concrete && !block.readOnly && <TestConnection {...target} />}
            {installing && keys && (
                <InstallKey
                    report={report}
                    keys={keys}
                    workspace={hosts.organization.workspace}
                    row={target.row}
                    close={() => setInstalling(false)}
                />
            )}
        </div>
    );
}
