const multer = require('multer');
const ApiError = require('../utils/ApiError');

function notFound(req, _res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist`));
}

// Every error leaves the API in one shape: { error: { code, message, details? } }
function errorHandler(err, _req, res, _next) {
  let error = err;
  if (err instanceof multer.MulterError) {
    error = ApiError.badRequest(err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 2 MB)' : err.message);
  } else if (err.name === 'CastError') {
    error = ApiError.badRequest(`Invalid value for ${err.path}`);
  } else if (err.code === 11000) {
    error = ApiError.conflict('A record with the same unique value already exists');
  } else if (err.type === 'entity.parse.failed') {
    error = ApiError.badRequest('Request body is not valid JSON');
  } else if (err.type === 'entity.too.large') {
    error = ApiError.badRequest('Request body is too large');
  }

  if (!(error instanceof ApiError)) {
    console.error('[unhandled]', err);
    error = new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side');
  }
  res.status(error.status).json({ error: { code: error.code, message: error.message, details: error.details } });
}

module.exports = { notFound, errorHandler };
