const { LogUpload, Service } = require('../models');
const ApiError = require('../utils/ApiError');
const { analyzeLog } = require('../services/logParser');
const { recordActivity } = require('../services/activityService');

const OBJECT_ID = /^[a-f\d]{24}$/i;

async function upload(req, res) {
  if (!req.file) throw ApiError.badRequest('Attach a log file in the "file" field', [{ field: 'file', message: 'File is required' }]);
  const serviceId = req.body.serviceId || null;
  if (serviceId && (!OBJECT_ID.test(serviceId) || !(await Service.exists({ _id: serviceId })))) {
    throw ApiError.badRequest('Selected service does not exist', [{ field: 'serviceId', message: 'Unknown service' }]);
  }
  const text = req.file.buffer.toString('utf8');
  if (!text.trim()) throw ApiError.badRequest('The log file is empty', [{ field: 'file', message: 'File is empty' }]);
  if (text.includes('\u0000')) throw ApiError.badRequest('The file looks binary, not a text log', [{ field: 'file', message: 'Not a text file' }]);

  const parsed = analyzeLog(text);
  const log = await LogUpload.create({
    fileName: req.file.originalname, service: serviceId, sizeBytes: req.file.size, ...parsed,
    uploadedBy: req.user._id, uploadedByName: req.user.name,
  });
  const errorGroups = log.groups.filter((g) => ['FATAL', 'ERROR'].includes(g.level)).length;
  await recordActivity(req.user, 'log.uploaded', 'log', log._id,
    `${req.user.name} uploaded ${log.fileName}: ${log.totalLines} lines, ${errorGroups} error group(s)`);
  const result = log.toJSON();
  delete result.entries;
  res.status(201).json({ log: { ...result, service: serviceId ? await Service.findById(serviceId).select('name environment') : null } });
}

async function list(_req, res) {
  const logs = await LogUpload.find().populate('service', 'name environment').sort({ createdAt: -1 }).limit(50);
  res.json({ logs });
}

async function get(req, res) {
  const log = await LogUpload.findById(req.valid.params.id).select('+entries').populate('service', 'name environment');
  if (!log) throw ApiError.notFound('Log upload not found');
  res.json({ log });
}

async function remove(req, res) {
  const log = await LogUpload.findByIdAndDelete(req.valid.params.id);
  if (!log) throw ApiError.notFound('Log upload not found');
  await recordActivity(req.user, 'log.deleted', 'log', log._id, `${req.user.name} deleted log ${log.fileName}`);
  res.status(204).end();
}

module.exports = { upload, list, get, remove };
