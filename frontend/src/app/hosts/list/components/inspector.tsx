import { AnimatePresence } from 'motion/react';
import type { ReactNode } from 'react';
import type { Inventory } from '@/app/keys/types';
import { Review } from '@/app/hosts/edit/components/review';
import { Sheet } from '@/app/hosts/edit/components/sheet';
import type { HostReport } from '@/app/hosts/types';
import type { OrganizationIndex } from '../use-organization';
import type { useHostList } from '../use-host-list';
import { useInspector } from '../use-inspector';
import { Scope, type HostRow } from './scope';
import '../inspector.scss';

interface Props {
    row?: HostRow;
    organization?: OrganizationIndex;
    symbol?: ReactNode;
    report: HostReport;
    hosts: ReturnType<typeof useHostList>;
    onOpenKey?: (path: string) => void;
    inventory?: Inventory;
    testConnection?: ReactNode;
}

export function Inspector({ row, organization, symbol, report, hosts, onOpenKey, inventory, testConnection }: Props) {
    const editor = useInspector(report, row?.block, hosts);
    const { form, preview, panel, dialog, dirty, needsReload, previewing, opening, reloading } = editor;

    return (
        <>
            <section
                ref={panel}
                className="live"
                aria-hidden={dialog !== null || !!preview}
                inert={dialog !== null || !!preview}
            >
                <form.AppForm>
                    <form.Form>
                        <fieldset disabled={previewing || opening || reloading || hosts.organization.editing}>
                            <Scope
                                block={row?.block}
                                aliases={row?.aliases ?? []}
                                name={row?.name ?? ''}
                                identities={row?.identities}
                                organization={row?.organization ?? organization}
                                symbol={symbol}
                                loading={dirty || needsReload || hosts.organization.saving}
                                editor={editor}
                                onOpenKey={onOpenKey}
                                inventory={inventory?.revision === report.revision ? inventory : undefined}
                                testConnection={testConnection}
                            />
                        </fieldset>
                    </form.Form>
                </form.AppForm>
            </section>
            <Sheet editor={editor} />
            <AnimatePresence>{preview && <Review editor={editor} preview={preview} />}</AnimatePresence>
        </>
    );
}
