const { Service, Incident, ConfigComparison, LogUpload, Deployment, Activity } = require('../models');
const { buildImpact } = require('../services/impactAnalyzer');
const { buildAnalysis } = require('./incidentController');

const DAY = 86400000;

async function errorTrend() {
  const since = new Date(Date.now() - 6 * DAY);
  since.setUTCHours(0, 0, 0, 0);
  const rows = await LogUpload.aggregate([
    { $unwind: '$entries' },
    { $match: { 'entries.timestamp': { $gte: since }, 'entries.level': { $in: ['FATAL', 'ERROR', 'WARN'] } } },
    { $group: { _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$entries.timestamp' } }, level: '$entries.level' }, count: { $sum: 1 } } },
  ]);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(since.getTime() + i * DAY).toISOString().slice(0, 10);
    const pick = (levels) => rows.filter((r) => r._id.day === day && levels.includes(r._id.level)).reduce((s, r) => s + r.count, 0);
    return { date: day, errors: pick(['FATAL', 'ERROR']), warnings: pick(['WARN']) };
  });
}

async function dashboard(_req, res) {
  const [services, activeIncidents, comparisons, deployments, deploymentsWeek, activity, trend] = await Promise.all([
    Service.find().populate('dependencies', 'name status'),
    Incident.find({ status: { $ne: 'resolved' } }).select('number title severity status createdAt').populate('service', 'name').sort({ createdAt: -1 }),
    ConfigComparison.find().select('riskLevel differences'),
    Deployment.find().sort({ deployedAt: -1 }).limit(6).populate('service', 'name environment'),
    Deployment.countDocuments({ deployedAt: { $gte: new Date(Date.now() - 7 * DAY) } }),
    Activity.find().sort({ createdAt: -1 }).limit(10),
    errorTrend(),
  ]);
  const { impact } = buildImpact(services);
  const unhealthy = services.filter((s) => s.status !== 'healthy');
  res.json({
    services: {
      total: services.length,
      healthy: services.length - unhealthy.length,
      unhealthy: unhealthy.length,
      potentiallyAffected: impact.size,
      unhealthyList: unhealthy.map((s) => ({ id: String(s._id), name: s.name, status: s.status })),
    },
    incidents: {
      active: activeIncidents.length,
      critical: activeIncidents.filter((i) => ['critical', 'high'].includes(i.severity)).length,
      list: activeIncidents.slice(0, 5),
    },
    configChanges: {
      comparisons: comparisons.length,
      differences: comparisons.reduce((s, c) => s + c.differences.length, 0),
      highRisk: comparisons.filter((c) => ['high', 'critical'].includes(c.riskLevel)).length,
    },
    deployments: { lastSevenDays: deploymentsWeek, recent: deployments },
    errorTrend: trend,
    activity,
  });
}

async function activityFeed(req, res) {
  const limit = Math.min(Number(req.query.limit) || 100, 200);
  const filter = req.query.entityType ? { entityType: String(req.query.entityType) } : {};
  res.json({ activity: await Activity.find(filter).sort({ createdAt: -1 }).limit(limit) });
}

// Cross-module intelligence: open incidents with analysis + patterns nobody is tracking yet.
async function insights(_req, res) {
  const [openIncidents, resolved, comparisons, logs, services, failedDeploys, allIncidents] = await Promise.all([
    Incident.find({ status: { $ne: 'resolved' } }).populate('service', 'name status environment').populate('assignee', 'name').populate('linkedConfigs', '-expectedRaw -actualRaw'),
    Incident.find({ status: 'resolved' }).select('number title resolution service').populate('service', 'name').sort({ 'resolution.resolvedAt': -1 }).limit(5),
    ConfigComparison.find({ riskLevel: { $in: ['high', 'critical'] } }).select('name riskScore riskLevel differences createdAt').populate('service', 'name'),
    LogUpload.find().select('fileName groups service createdAt').populate('service', 'name'),
    Service.find().select('name status'),
    Deployment.find({ status: 'failed', deployedAt: { $gte: new Date(Date.now() - 7 * DAY) } }).populate('service', 'name'),
    Incident.find().select('linkedConfigs linkedLogGroups service status'),
  ]);

  const linkedConfigs = new Set(allIncidents.flatMap((i) => i.linkedConfigs.map(String)));
  const linkedGroups = new Set(allIncidents.flatMap((i) => i.linkedLogGroups.map((g) => `${g.logUpload}|${g.fingerprint}`)));
  const servicesWithOpen = new Set(allIncidents.filter((i) => i.status !== 'resolved' && i.service).map((i) => String(i.service)));

  const patterns = [
    ...comparisons.filter((c) => !linkedConfigs.has(String(c._id))).map((c) => ({
      type: 'config', severity: c.riskLevel, title: `Untracked ${c.riskLevel}-risk config drift: ${c.name}`,
      detail: c.differences.filter((d) => d.severity === 'high').map((d) => d.key).join(', ') || `${c.differences.length} change(s)`,
      action: 'Create an incident or confirm the change was intended', ref: { kind: 'config', id: String(c._id) },
    })),
    ...logs.flatMap((l) => l.groups.filter((g) => ['FATAL', 'ERROR'].includes(g.level) && g.count >= 5 && !linkedGroups.has(`${l._id}|${g.fingerprint}`)).map((g) => ({
      type: 'log', severity: g.count >= 20 ? 'high' : 'medium', title: `Recurring error (${g.count}×) in ${l.fileName}`,
      detail: g.signature, action: g.suggestion?.steps?.[0] || 'Investigate and link to an incident', ref: { kind: 'log', id: String(l._id) },
    }))),
    ...services.filter((s) => s.status !== 'healthy' && !servicesWithOpen.has(String(s._id))).map((s) => ({
      type: 'service', severity: s.status === 'down' ? 'critical' : 'medium', title: `${s.name} is ${s.status} with no open incident`,
      detail: 'Unhealthy service is not being tracked', action: 'Open an incident and assign an engineer', ref: { kind: 'service', id: String(s._id) },
    })),
    ...failedDeploys.map((d) => ({
      type: 'deployment', severity: 'medium', title: `Failed deployment of ${d.service?.name} ${d.version}`,
      detail: d.notes || 'Deployment marked failed', action: 'Review release notes and roll back if needed', ref: { kind: 'service', id: String(d.service?._id) },
    })),
  ];

  const incidents = [];
  for (const incident of openIncidents) {
    const analysis = await buildAnalysis(incident);
    incidents.push({ id: String(incident._id), number: incident.number, title: incident.title, severity: incident.severity, status: incident.status, service: incident.service?.name, assignee: incident.assignee?.name, analysis });
  }
  const lessons = resolved.map((i) => ({ id: String(i._id), number: i.number, title: i.title, service: i.service?.name, rootCause: i.resolution?.rootCause, fix: i.resolution?.fix, preventiveActions: i.resolution?.preventiveActions || [] }));
  res.json({ incidents, patterns, lessons });
}

module.exports = { dashboard, activityFeed, insights };
