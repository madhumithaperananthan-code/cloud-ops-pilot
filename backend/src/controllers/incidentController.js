const { Incident, Service, LogUpload, ConfigComparison, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { analyzeIncident } = require('../services/incidentAnalyzer');
const { generateReport } = require('../services/reportGenerator');
const { generateIncidentSummary } = require('../services/aiService');
const { recordActivity } = require('../services/activityService');

const label = (incident) => `INC-${String(incident.number).padStart(3, '0')}`;
const entry = (user, type, message) => ({ type, message, actorName: user.name, at: new Date() });

const loadIncident = async (id) => {
  const incident = await Incident.findById(id)
    .populate('service', 'name status environment')
    .populate('assignee', 'name email role')
    .populate('reporter', 'name')
    .populate('linkedConfigs', '-expectedRaw -actualRaw');
  if (!incident) throw ApiError.notFound('Incident not found');
  return incident;
};

async function buildAnalysis(incident) {
  const services = await Service.find().populate('dependencies', 'name status');
  const uploadIds = [...new Set(incident.linkedLogGroups.map((g) => String(g.logUpload)))];
  const uploads = await LogUpload.find({ _id: { $in: uploadIds } });
  const logGroups = incident.linkedLogGroups.map((link) => {
    const up = uploads.find((u) => String(u._id) === String(link.logUpload));
    const group = up?.groups.find((g) => g.fingerprint === link.fingerprint);
    return group ? { ...group.toObject(), fileName: up.fileName } : null;
  }).filter(Boolean);
  return analyzeIncident({ incident, configs: incident.linkedConfigs.filter(Boolean), logGroups, services });
}

async function resolveLinks({ serviceId, assigneeId, linkedConfigIds, linkedLogGroups }) {
  const out = {};
  if (serviceId !== undefined) {
    if (serviceId && !(await Service.exists({ _id: serviceId }))) throw ApiError.badRequest('Selected service does not exist', [{ field: 'serviceId', message: 'Unknown service' }]);
    out.service = serviceId || null;
  }
  if (assigneeId !== undefined) {
    const assignee = assigneeId ? await User.findOne({ _id: assigneeId, role: { $in: ['admin', 'engineer'] } }) : null;
    if (assigneeId && !assignee) throw ApiError.badRequest('Assignee must be an engineer or admin', [{ field: 'assigneeId', message: 'Invalid assignee' }]);
    out.assignee = assignee;
  }
  if (linkedConfigIds !== undefined) {
    if ((await ConfigComparison.countDocuments({ _id: { $in: linkedConfigIds } })) !== new Set(linkedConfigIds).size) {
      throw ApiError.badRequest('One or more linked configuration comparisons do not exist', [{ field: 'linkedConfigIds', message: 'Unknown comparison' }]);
    }
    out.linkedConfigs = [...new Set(linkedConfigIds)];
  }
  if (linkedLogGroups !== undefined) {
    const uploads = await LogUpload.find({ _id: { $in: linkedLogGroups.map((g) => g.logUploadId) } });
    out.linkedLogGroups = linkedLogGroups.map((ref) => {
      const group = uploads.find((u) => String(u._id) === ref.logUploadId)?.groups.find((g) => g.fingerprint === ref.fingerprint);
      if (!group) throw ApiError.badRequest('One or more linked error groups do not exist', [{ field: 'linkedLogGroups', message: 'Unknown error group' }]);
      return { logUpload: ref.logUploadId, fingerprint: group.fingerprint, signature: group.signature, level: group.level, count: group.count };
    });
  }
  return out;
}

// Retries on the unique index if two incidents are created at the same moment.
async function createWithNextNumber(data, attempts = 3) {
  const last = await Incident.findOne().sort({ number: -1 }).select('number');
  try {
    return await Incident.create({ ...data, number: (last?.number || 0) + 1 });
  } catch (err) {
    if (err.code === 11000 && attempts > 1) return createWithNextNumber(data, attempts - 1);
    throw err;
  }
}

async function list(req, res) {
  const filter = {};
  if (['open', 'investigating', 'resolved'].includes(req.query.status)) filter.status = req.query.status;
  if (['critical', 'high', 'medium', 'low'].includes(req.query.severity)) filter.severity = req.query.severity;
  const incidents = await Incident.find(filter).select('-timeline')
    .populate('service', 'name status').populate('assignee', 'name').sort({ createdAt: -1 }).limit(100);
  res.json({ incidents });
}

async function get(req, res) {
  const incident = await loadIncident(req.valid.params.id);
  res.json({ incident, analysis: await buildAnalysis(incident) });
}

async function create(req, res) {
  const { title, description, severity } = req.body;
  const links = await resolveLinks(req.body);
  const timeline = [entry(req.user, 'created', `Incident created by ${req.user.name}`)];
  if (links.assignee) timeline.push(entry(req.user, 'assignment', `Assigned to ${links.assignee.name}`));
  if (links.linkedConfigs.length || links.linkedLogGroups.length) {
    timeline.push(entry(req.user, 'link', `Linked ${links.linkedConfigs.length} config comparison(s) and ${links.linkedLogGroups.length} error group(s)`));
  }
  const incident = await createWithNextNumber({
    title, description, severity, status: 'open',
    ...links, assignee: links.assignee?._id || null, reporter: req.user._id, timeline,
  });
  await recordActivity(req.user, 'incident.created', 'incident', incident._id, `${req.user.name} opened ${label(incident)} "${title}" (${severity})`);
  res.status(201).json({ incident });
}

const TRANSITIONS = { open: ['investigating'], investigating: ['open'], resolved: ['investigating'] };

async function update(req, res) {
  const incident = await Incident.findById(req.valid.params.id);
  if (!incident) throw ApiError.notFound('Incident not found');
  const body = req.body;
  const links = await resolveLinks(body);
  const events = [];

  if (body.status && body.status !== incident.status) {
    if (!TRANSITIONS[incident.status].includes(body.status)) throw ApiError.badRequest(`Cannot move an incident from ${incident.status} to ${body.status}`);
    events.push(entry(req.user, 'status', incident.status === 'resolved' ? 'Incident reopened for investigation' : `Status changed ${incident.status} → ${body.status}`));
    incident.status = body.status;
  }
  if (body.severity && body.severity !== incident.severity) {
    events.push(entry(req.user, 'severity', `Severity changed ${incident.severity} → ${body.severity}`));
    incident.severity = body.severity;
  }
  if ('assignee' in links && String(links.assignee?._id || '') !== String(incident.assignee || '')) {
    events.push(entry(req.user, 'assignment', links.assignee ? `Assigned to ${links.assignee.name}` : 'Unassigned'));
    incident.assignee = links.assignee?._id || null;
  }
  if (links.linkedConfigs || links.linkedLogGroups) {
    if (links.linkedConfigs) incident.linkedConfigs = links.linkedConfigs;
    if (links.linkedLogGroups) incident.linkedLogGroups = links.linkedLogGroups;
    events.push(entry(req.user, 'link', `Evidence updated: ${incident.linkedConfigs.length} config comparison(s), ${incident.linkedLogGroups.length} error group(s)`));
  }
  if ('service' in links) incident.service = links.service;
  if (body.title) incident.title = body.title;
  if (body.description !== undefined) incident.description = body.description;
  if ((body.title || body.description !== undefined) && !events.length) events.push(entry(req.user, 'update', 'Incident details updated'));

  incident.timeline.push(...events);
  await incident.save();
  await recordActivity(req.user, 'incident.updated', 'incident', incident._id, `${req.user.name} updated ${label(incident)}: ${events.map((e) => e.message).join('; ') || 'details'}`);
  const full = await loadIncident(incident._id);
  res.json({ incident: full, analysis: await buildAnalysis(full) });
}

async function addNote(req, res) {
  const incident = await Incident.findById(req.valid.params.id);
  if (!incident) throw ApiError.notFound('Incident not found');
  incident.timeline.push(entry(req.user, 'note', req.body.message));
  await incident.save();
  await recordActivity(req.user, 'incident.note', 'incident', incident._id, `${req.user.name} added a note to ${label(incident)}`);
  res.status(201).json({ timeline: incident.timeline });
}

async function resolve(req, res) {
  const incident = await Incident.findById(req.valid.params.id);
  if (!incident) throw ApiError.notFound('Incident not found');
  if (incident.status === 'resolved') throw ApiError.conflict('Incident is already resolved');
  const { rootCause, fix, preventiveActions } = req.body;
  incident.status = 'resolved';
  incident.resolution = { rootCause, fix, preventiveActions, resolvedByName: req.user.name, resolvedAt: new Date() };
  incident.timeline.push(entry(req.user, 'resolution', `Resolved: ${fix}`));
  incident.aiSummary = undefined; // summary described the unresolved state; regenerate if needed
  await incident.save();
  await recordActivity(req.user, 'incident.resolved', 'incident', incident._id, `${req.user.name} resolved ${label(incident)}`);
  const full = await loadIncident(incident._id);
  res.json({ incident: full, analysis: await buildAnalysis(full) });
}

async function report(req, res) {
  const incident = await loadIncident(req.valid.params.id);
  const analysis = await buildAnalysis(incident);
  res.json({ fileName: `${label(incident)}-report.md`, markdown: generateReport(incident, analysis) });
}

async function aiSummary(req, res) {
  const incident = await loadIncident(req.valid.params.id);
  const text = await generateIncidentSummary(incident, await buildAnalysis(incident));
  incident.aiSummary = { text, generatedAt: new Date() };
  incident.timeline.push(entry(req.user, 'ai', 'AI summary generated'));
  await incident.save();
  await recordActivity(req.user, 'incident.ai_summary', 'incident', incident._id, `${req.user.name} generated an AI summary for ${label(incident)}`);
  res.json({ aiSummary: incident.aiSummary });
}

module.exports = { list, get, create, update, addNote, resolve, report, aiSummary, buildAnalysis };
