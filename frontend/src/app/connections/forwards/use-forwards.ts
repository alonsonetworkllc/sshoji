import { attempt } from '@logosdx/utils';
import { useEffect, useState } from 'react';
import { listenForForwards, readForwards } from '@/app/connections/api';
import type { ForwardStatus } from '@/app/connections/types';

export function useForwards() {
    const [statuses, setStatuses] = useState<ForwardStatus[]>([]);

    useEffect(() => {
        let active = true;
        let received = false;

        const subscription = attempt(() =>
            listenForForwards((next) => {
                received = true;

                if (active) setStatuses(next);
            }),
        );

        // Listen first, so a change during the read is not lost. An event is newer than the read.
        void subscription.then(async () => {
            const [current] = await attempt(readForwards);

            if (active && !received && current) setStatuses(current);
        });

        return () => {
            active = false;

            void subscription.then(([stop]) => stop?.());
        };
    }, []);

    return statuses;
}
