const ApiError = require('../utils/ApiError');

// Validates req[source] with a zod schema; body is replaced with the parsed (sanitised) value.
const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.') || source, message: i.message }));
    return next(new ApiError(400, 'VALIDATION_ERROR', details[0]?.message || 'Some fields are invalid', details));
  }
  if (source === 'body') req.body = result.data;
  else req.valid = { ...req.valid, [source]: result.data };
  next();
};

module.exports = validate;
