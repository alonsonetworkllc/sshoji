import Joi from 'joi';
import type { HostDraft } from '@/app/hosts/types';

const address = Joi.alternatives().try(
    Joi.string()
        .max(255)
        .pattern(/^(?!-)(?=.*[a-z0-9])[a-z0-9._-]+$/i),
    Joi.string().ip({ version: ['ipv6'], cidr: 'forbidden' }),
);

const encoder = new TextEncoder();

export const identityLimit = 100;

export function draftSchema(original: HostDraft) {
    const alias = Joi.alternatives().try(
        address,
        Joi.string()
            .max(255)
            .pattern(/^(?!-)(?=.*[*?])[a-z0-9._*?-]+$/i),
    );

    const destination = original.alias ? address.allow('', original.destination) : address;

    return Joi.object<HostDraft>({
        alias: (original.alias ? alias.allow(original.alias) : alias)
            .required()
            .messages({ '*': 'editor.errors.invalidAlias' }),
        destination: destination
            .when('alias', { is: Joi.string().pattern(/[*?]/), then: Joi.any().allow('') })
            .required()
            .messages({ '*': 'editor.errors.invalidDestination' }),
        user: Joi.string()
            .allow('', original.user)
            .max(255)
            .pattern(/^(?!-)(?=.*[a-z0-9])[a-z0-9._+@-]+$/i)
            .messages({ '*': 'editor.errors.invalidUser' }),
        port: Joi.string()
            .allow('', original.port)
            .pattern(/^\d{1,5}$/)
            .custom((value: string, helpers) => {
                const port = Number(value);

                return port >= 1 && port <= 65535 ? value : helpers.error('any.invalid');
            })
            .messages({ '*': 'editor.errors.invalidPort' }),
        identities: Joi.array()
            .max(identityLimit)
            .messages({ 'array.max': 'editor.errors.limit' })
            .items(
                Joi.string()
                    .pattern(/\S/)
                    .pattern(/[\p{Cc}\u2028\u2029]/u, { invert: true })
                    .custom((value: string, helpers) =>
                        encoder.encode(value).length <= 4096 ? value : helpers.error('any.invalid'),
                    )
                    .messages({ '*': 'editor.errors.invalidIdentity' }),
            ),
    }).prefs({ abortEarly: false, convert: false });
}
