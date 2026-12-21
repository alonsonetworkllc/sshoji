import Joi from 'joi';

export const fileName = Joi.string()
    .required()
    .pattern(/^(?!\.{1,2}$)(?=.*\S)[^/\\]+$/)
    .messages({ '*': 'keys.basename' });
