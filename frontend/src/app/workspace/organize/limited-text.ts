import Joi from 'joi';

/** Counts trimmed characters, like the native limit, so an emoji counts once. */
export function limitedText(limit: number, message: string) {
    return Joi.string()
        .allow('')
        .custom((value: string, helpers) => ([...value.trim()].length > limit ? helpers.error('string.max') : value))
        .messages({ '*': message });
}
