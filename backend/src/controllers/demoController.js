const { resetDemo } = require('../services/seedService');
const { SAMPLE_FILES, expectedConfig, actualConfig, ordersLog } = require('../services/demoData');
const ApiError = require('../utils/ApiError');

async function reset(req, res) {
  await resetDemo(req.user);
  res.json({ message: 'Demo workspace reset' });
}

function samples(_req, res) {
  res.json({
    config: { name: 'orders-api production config', expected: expectedConfig, actual: actualConfig },
    log: { fileName: 'orders-api.log', content: ordersLog() },
  });
}

function download(req, res) {
  const build = SAMPLE_FILES[req.params.file];
  if (!build) throw ApiError.notFound('Sample file not found');
  res.attachment(req.params.file).type('text/plain').send(build());
}

module.exports = { reset, samples, download };
