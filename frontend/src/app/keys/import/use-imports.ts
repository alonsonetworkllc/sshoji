import { attempt } from '@logosdx/utils';
import { useCallback, useEffect, useRef, useState } from 'react';
import { chooseKeyImport, listenForImports } from '@/app/keys/api';
import type { ImportResult } from '@/app/keys/types';

export interface ImportTray {
    rows: { key: number; result: ImportResult }[];
    pickerFailed: boolean;
    listenerFailed: boolean;
    dragging: boolean;
    dismiss: (key: number) => void;
    refreshKeys: () => void;
}

export function useImports(refreshKeys: () => void) {
    const [rows, setRows] = useState<ImportTray['rows']>([]);
    const [choosing, setChoosing] = useState(false);
    const [pickerFailed, setPickerFailed] = useState(false);
    const [listenerFailed, setListenerFailed] = useState(false);
    const [dragging, setDragging] = useState(false);
    const sequence = useRef(0);

    const receive = useCallback(
        (results: ImportResult[]) => {
            if (!results.length) return;

            const batch = results.map((result) => ({ result, key: sequence.current++ }));

            setRows((current) => [...batch, ...current]);

            if (results.some((result) => result.status === 'imported')) refreshKeys();
        },
        [refreshKeys],
    );

    useEffect(() => {
        let active = true;

        const subscription = attempt(() =>
            listenForImports((results) => {
                if (active) receive(results);
            }, setDragging),
        );

        void subscription.then(([stop]) => {
            if (active && !stop) setListenerFailed(true);
        });

        return () => {
            active = false;

            void attempt(async () => {
                const [stop] = await subscription;

                await stop?.();
            });
        };
    }, [receive]);

    async function choose() {
        setChoosing(true);
        setPickerFailed(false);

        const [results] = await attempt(chooseKeyImport);

        setChoosing(false);

        if (results) receive(results);
        else setPickerFailed(true);
    }

    function dismiss(key: number) {
        setRows((current) => current.filter((row) => row.key !== key));
    }

    return { rows, choose, choosing, pickerFailed, listenerFailed, dragging, dismiss, refreshKeys };
}
