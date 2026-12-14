const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { MAX_LOG_BYTES } = require('../config/constants');

const logUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_LOG_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (/\.(log|txt)$/i.test(file.originalname)) return cb(null, true);
    cb(ApiError.badRequest('Only .log or .txt files are supported'));
  },
}).single('file');

module.exports = { logUpload };
