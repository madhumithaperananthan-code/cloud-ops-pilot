const { ConfigComparison, Service, Incident } = require('../models');
const ApiError = require('../utils/ApiError');
const { compareConfigs } = require('../services/configDiff');
const { scoreConfig } = require('../services/riskEngine');
const { recordActivity } = require('../services/activityService');

async function compare(req, res) {
  const { name, serviceId, format, expected, actual } = req.body;
  if (serviceId && !(await Service.exists({ _id: serviceId }))) throw ApiError.badRequest('Selected service does not exist', [{ field: 'serviceId', message: 'Unknown service' }]);
  const result = compareConfigs(expected, actual, format);
  const risk = scoreConfig(result.differences);
  const comparison = await ConfigComparison.create({
    name, service: serviceId || null, format: result.format, expectedRaw: expected, actualRaw: actual,
    differences: result.differences, summary: result.summary, riskScore: risk.score, riskLevel: risk.level,
    createdBy: req.user._id, createdByName: req.user.name,
  });
  await recordActivity(req.user, 'config.compared', 'config', comparison._id,
    `${req.user.name} compared "${name}": ${result.differences.length} change(s), risk ${risk.score} (${risk.level})`);
  res.status(201).json({ comparison: await comparison.populate('service', 'name environment') });
}

async function list(_req, res) {
  const comparisons = await ConfigComparison.find().select('-expectedRaw -actualRaw').populate('service', 'name environment').sort({ createdAt: -1 }).limit(50);
  res.json({ comparisons });
}

async function get(req, res) {
  const comparison = await ConfigComparison.findById(req.valid.params.id).populate('service', 'name environment');
  if (!comparison) throw ApiError.notFound('Comparison not found');
  res.json({ comparison });
}

async function remove(req, res) {
  const { id } = req.valid.params;
  const comparison = await ConfigComparison.findByIdAndDelete(id);
  if (!comparison) throw ApiError.notFound('Comparison not found');
  await Incident.updateMany({ linkedConfigs: id }, { $pull: { linkedConfigs: id } });
  await recordActivity(req.user, 'config.deleted', 'config', id, `${req.user.name} deleted comparison "${comparison.name}"`);
  res.status(204).end();
}

module.exports = { compare, list, get, remove };
