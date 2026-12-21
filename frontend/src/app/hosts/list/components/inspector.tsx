import { AnimatePresence } from 'motion/react';
import { Review } from '@/app/hosts/edit/components/review';
import { Sheet } from '@/app/hosts/edit/components/sheet';
import type { HostReport } from '@/app/hosts/types';
import type { useHostList } from '../use-host-list';
import { useInspector } from '../use-inspector';
import { Scope, type HostRow } from './scope';
import '../inspector.scss';

interface Props {
    row: HostRow;
    report: HostReport;
    hosts: ReturnType<typeof useHostList>;
}

export function Inspector({ row, report, hosts }: Props) {
    const editor = useInspector(report, row.block, hosts);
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
                        <fieldset disabled={previewing || opening || reloading}>
                            <Scope {...row} loading={dirty || needsReload} editor={editor} />
                        </fieldset>
                    </form.Form>
                </form.AppForm>
            </section>
            <Sheet editor={editor} />
            <AnimatePresence>{preview && <Review editor={editor} preview={preview} />}</AnimatePresence>
        </>
    );
}
