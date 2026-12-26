import Joi from 'joi';
import { limitedText } from '@/app/workspace/organize/limited-text';
import type { ForwardStatus } from '@/app/connections/types';
import type { Forward, Machine } from '@/app/workspace/types';

function port(lowest: number, message: string) {
    return Joi.number().integer().min(lowest).max(65535).required().messages({ '*': message });
}

export const forwardSchema = Joi.object({
    listenPort: port(1024, 'forwards.listenPortLimit'),
    targetHost: Joi.string()
        .trim()
        .max(253)
        .pattern(/^[a-z0-9._:][a-z0-9._:-]*$/i)
        .required()
        .messages({ '*': 'forwards.targetHostInvalid' }),
    targetPort: port(1, 'forwards.targetPortLimit'),
    label: limitedText(80, 'forwards.labelLimit'),
    openToNetwork: Joi.boolean().required(),
}).prefs({ abortEarly: false });

export function forwardTarget({ targetHost, targetPort }: Forward) {
    const host = targetHost.includes(':') ? `[${targetHost}]` : targetHost;

    return `${host}:${targetPort}`;
}

export function isOn({ state }: ForwardStatus) {
    return state !== 'failed';
}

/** The sections of the list of all forwards, in order. */
export const forwardSections = ['favorites', 'active', 'others'] as const;

export function forwardSection({ favorite }: Forward, active: boolean): (typeof forwardSections)[number] {
    if (favorite) return 'favorites';

    return active ? 'active' : 'others';
}

export function portOwner(machines: Machine[], listenPort: number) {
    return machines.find(({ forwards }) => forwards.some((forward) => forward.listenPort === listenPort));
}
