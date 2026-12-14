const { Service, Deployment, Incident } = require('../models');
const ApiError = require('../utils/ApiError');
const { buildImpact, blastRadius, wouldCreateCycle, idOf } = require('../services/impactAnalyzer');
const { recordActivity } = require('../services/activityService');

const loadGraph = () => Service.find().populate('dependencies', 'name status environment').sort({ name: 1 });

function decorate(services) {
  const { dependents, impact } = buildImpact(services);
  const names = new Map(services.map((s) => [idOf(s), s.name]));
  return services.map((s) => {
    const id = idOf(s);
    const roots = impact.get(id);
    return {
      ...s.toJSON(),
      dependents: (dependents.get(id) || []).map((d) => ({ id: d, name: names.get(d) })),
      impact: { potentiallyAffected: Boolean(roots), rootCauses: roots ? [...roots] : [] },
    };
  });
}

function assertIdsExist(all, ids) {
  const known = new Set(all.map(idOf));
  const missing = ids.filter((id) => !known.has(id));
  if (missing.length) throw ApiError.badRequest('One or more selected services do not exist', [{ field: 'dependencies', message: 'Unknown service id' }]);
}

const toGraph = (all) => all.map((s) => ({ id: idOf(s), deps: s.dependencies.map(idOf) }));

async function listServices(_req, res) {
  res.json({ services: decorate(await loadGraph()) });
}

async function getService(req, res) {
  const { id } = req.valid.params;
  const services = await loadGraph();
  const service = decorate(services).find((s) => s.id === id);
  if (!service) throw ApiError.notFound('Service not found');
  const [deployments, incidents] = await Promise.all([
    Deployment.find({ service: id }).sort({ deployedAt: -1 }).limit(20),
    Incident.find({ service: id }).select('number title status severity createdAt').sort({ createdAt: -1 }).limit(10),
  ]);
  const radius = blastRadius(services, id).map((rid) => services.find((s) => idOf(s) === rid)).map((s) => ({ id: idOf(s), name: s.name, status: s.status }));
  res.json({ service, deployments, incidents, blastRadius: radius });
}

async function createService(req, res) {
  const { usedBy, ...data } = req.body;
  const all = await Service.find().select('name environment dependencies');
  assertIdsExist(all, [...data.dependencies, ...usedBy]);
  if (all.some((s) => s.name === data.name && s.environment === data.environment)) {
    throw ApiError.conflict(`A service named ${data.name} already exists in ${data.environment}`);
  }
  if (usedBy.some((u) => data.dependencies.includes(u))) {
    throw ApiError.badRequest('A service cannot be both a dependency and a dependent', [{ field: 'usedBy', message: 'Creates a circular dependency' }]);
  }
  const service = await Service.create(data);
  if (usedBy.length) {
    const graph = [...toGraph(all), { id: idOf(service), deps: data.dependencies }];
    if (usedBy.some((u) => wouldCreateCycle(graph, u, [...graph.find((n) => n.id === u).deps, idOf(service)]))) {
      await service.deleteOne();
      throw ApiError.badRequest('These connections would create a circular dependency', [{ field: 'usedBy', message: 'Creates a circular dependency' }]);
    }
    await Service.updateMany({ _id: { $in: usedBy } }, { $addToSet: { dependencies: service._id } });
  }
  await recordActivity(req.user, 'service.created', 'service', service._id, `${req.user.name} registered service ${service.name} (${service.environment})`);
  res.status(201).json({ service });
}

async function updateService(req, res) {
  const { id } = req.valid.params;
  const service = await Service.findById(id);
  if (!service) throw ApiError.notFound('Service not found');
  const updates = Object.fromEntries(Object.entries(req.body).filter(([, v]) => v !== undefined));

  if (updates.dependencies) {
    if (updates.dependencies.includes(id)) throw ApiError.badRequest('A service cannot depend on itself', [{ field: 'dependencies', message: 'Cannot depend on itself' }]);
    const all = await Service.find().select('dependencies');
    assertIdsExist(all, updates.dependencies);
    if (wouldCreateCycle(toGraph(all), id, updates.dependencies)) {
      throw ApiError.badRequest('This dependency would create a circular relationship', [{ field: 'dependencies', message: 'Creates a circular dependency' }]);
    }
  }
  const previousStatus = service.status;
  Object.assign(service, updates);
  if (updates.status && updates.status !== previousStatus) service.lastStatusChange = new Date();
  await service.save();

  const message = updates.status && updates.status !== previousStatus
    ? `${req.user.name} marked ${service.name} as ${service.status} (was ${previousStatus})`
    : `${req.user.name} updated service ${service.name}`;
  await recordActivity(req.user, 'service.updated', 'service', service._id, message);
  res.json({ service });
}

async function deleteService(req, res) {
  const { id } = req.valid.params;
  const service = await Service.findByIdAndDelete(id);
  if (!service) throw ApiError.notFound('Service not found');
  await Promise.all([
    Service.updateMany({ dependencies: id }, { $pull: { dependencies: id } }),
    Deployment.deleteMany({ service: id }),
  ]);
  await recordActivity(req.user, 'service.deleted', 'service', id, `${req.user.name} removed service ${service.name}`);
  res.status(204).end();
}

async function addDeployment(req, res) {
  const { id } = req.valid.params;
  const service = await Service.findById(id);
  if (!service) throw ApiError.notFound('Service not found');
  const deployment = await Deployment.create({ ...req.body, service: id, deployedBy: req.user._id, deployedByName: req.user.name });
  if (deployment.status === 'success') {
    service.version = deployment.version;
    await service.save();
  }
  await recordActivity(req.user, 'deployment.created', 'deployment', deployment._id, `${req.user.name} recorded ${deployment.status} deployment of ${service.name} ${deployment.version}`);
  res.status(201).json({ deployment });
}

module.exports = { listServices, getService, createService, updateService, deleteService, addDeployment };
