import { attempt } from '@logosdx/utils';
import Joi from 'joi';
import { useState } from 'react';
import { importKey } from '@/app/keys/api';
import type { ImportResult } from '@/app/keys/types';
import { useAppForm } from '@/core/form';

const basename = Joi.object({
    name: Joi.string()
        .required()
        .pattern(/^(?!\.{1,2}$)(?=.*\S)[^/\\]+$/)
        .messages({ '*': 'keys.basename' }),
}).prefs({ abortEarly: false });

export function useNameForm(resolve: (name: string) => Promise<void>) {
    return useAppForm({
        defaultValues: { name: '' },
        validators: { onChange: basename, onSubmit: basename },
        onSubmit: ({ value }) => resolve(value.name),
    });
}

export function useResult(initial: ImportResult, refreshKeys: () => void) {
    const [result, setResult] = useState(initial);
    const [pending, setPending] = useState(false);
    const conflict = result.id !== null;
    const reusable = conflict && result.status === 'duplicate';

    async function resolve(name: string | null) {
        const { id } = result;

        if (!id || pending) return;

        setPending(true);

        const [next] = await attempt(() => importKey(id, name));

        setPending(false);
        setResult(next ?? { ...result, status: 'failed', id: null });

        if (next?.status === 'imported' || next?.status === 'reused') refreshKeys();
    }

    return { result, pending, conflict, reusable, resolve, reuse: () => resolve(null) };
}
