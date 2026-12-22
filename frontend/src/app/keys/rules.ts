import Joi from 'joi';

export function literalIdentity(path: string) {
    if (/[%*?\p{Cc}\u2028\u2029]|\$\{|PRIVATE KEY-----/u.test(path)) return false;

    return path.length * 3 <= 4096 || new TextEncoder().encode(path).length <= 4096;
}

export const fileName = Joi.string()
    .required()
    .pattern(/^(?!\.{1,2}$)(?=.*\S)[^/\\]+$/)
    .messages({ '*': 'keys.basename' });
