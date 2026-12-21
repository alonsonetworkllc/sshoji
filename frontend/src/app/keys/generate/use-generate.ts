import { attempt } from '@logosdx/utils';
import { useSelector } from '@tanstack/react-form';
import Joi from 'joi';
import { useState } from 'react';
import { generateKey, type GeneratedPair } from '@/app/keys/api';
import { fileName } from '@/app/keys/rules';
import { useAppForm } from '@/core/form';

const encoder = new TextEncoder();

const schema = Joi.object({
    name: fileName.max(251).pattern(/^[a-z0-9_](?:[a-z0-9_. -]*[a-z0-9_-])?$/i),
    comment: Joi.string()
        .allow('')
        .custom((value: string, helpers) =>
            value.length * 3 <= 1024 || encoder.encode(value).length <= 1024 ? value : helpers.error('any.invalid'),
        )
        .pattern(/^\P{Cc}*$/u)
        .messages({ '*': 'keys.generation.invalidComment' }),
    allowEmpty: Joi.boolean().required(),
    passphrase: Joi.string()
        .required()
        .when('allowEmpty', { is: true, then: Joi.valid('') })
        .messages({ '*': 'keys.generation.passphraseRequired' }),
    confirmation: Joi.string().valid(Joi.ref('passphrase')).messages({ '*': 'keys.generation.mismatch' }),
}).prefs({ abortEarly: false });

type Failure = 'invalidName' | 'invalidComment' | 'passphraseRequired' | 'unsafe' | 'unavailable' | 'failed';

type Message = `keys.generation.${Failure}` | 'keys.result.collision';

function message(error: unknown): Message {
    const code = error instanceof Error ? error.message : error;

    switch (code) {
        case 'collision':
            return 'keys.result.collision';
        case 'invalidName':
        case 'invalidComment':
        case 'passphraseRequired':
        case 'unsafe':
        case 'unavailable':
            return `keys.generation.${code}`;
        default:
            return 'keys.generation.failed';
    }
}

export function useGenerate(refreshKeys: () => void, close: () => void) {
    const [pair, setPair] = useState<GeneratedPair>();
    const [error, setError] = useState<Message>();

    const form = useAppForm({
        defaultValues: { name: '', comment: '', passphrase: '', confirmation: '', allowEmpty: false },
        validators: { onChange: schema, onSubmit: schema },
        onSubmit: async ({ value, formApi }) => {
            const { name, comment, passphrase, allowEmpty } = value;

            setError(undefined);

            const [created, failure] = await attempt(() => generateKey(name, comment, passphrase, allowEmpty));

            if (!created) {
                setError(message(failure));

                return;
            }

            formApi.reset();
            setPair(created);
            refreshKeys();
        },
    });

    const pending = useSelector(form.store, (state) => state.isSubmitting);
    const unencrypted = useSelector(form.store, (state) => state.values.allowEmpty);

    function toggle(checked: boolean) {
        form.setFieldValue('passphrase', '');
        form.setFieldValue('confirmation', '');
        form.setFieldValue('allowEmpty', checked);
    }

    function cancel() {
        if (pending) return;

        form.reset();
        close();
    }

    return { form, pair, error, pending, unencrypted, toggle, cancel };
}
