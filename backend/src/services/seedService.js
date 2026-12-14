const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { User, Service, Deployment, ConfigComparison, LogUpload, Incident, Activity } = require('../models');
const { analyzeLog } = require('./logParser');
const { authLog } = require('./demoData');
const { recordActivity } = require('./activityService');

const ago = (days, hours = 0) => new Date(Date.now() - days * 86400000 - hours * 3600000);

// Idempotent: creates demo accounts or resets their password/role/lock to the values in .env.
async function ensureDemoUsers() {
  for (const u of env.demoUsers) {
    const existing = await User.findOne({ email: u.email }).select('+passwordHash');
    const passwordHash = existing && (await bcrypt.compare(u.password, existing.passwordHash))
      ? existing.passwordHash : await bcrypt.hash(u.password, 10);
    if (!existing) await User.create({ name: u.name, email: u.email, role: u.role, passwordHash });
    else await User.updateOne({ _id: existing._id }, { $set: { role: u.role, passwordHash, failedLoginAttempts: 0 }, $unset: { lockUntil: 1 } });
  }
}

async function createServices() {
  const make = (data) => Service.create({ environment: 'production', status: 'healthy', ...data });
  const ordersDb = await make({ name: 'orders-db', owner: 'data-platform', version: 'postgres-15.4', tier: 'tier-1', description: 'Primary PostgreSQL database for orders' });
  const usersDb = await make({ name: 'users-db', owner: 'data-platform', version: 'postgres-15.4', tier: 'tier-1', description: 'User accounts database' });
  const redis = await make({ name: 'redis-cache', owner: 'platform', version: 'redis-7.2', tier: 'tier-2', description: 'Shared cache and session store' });
  const auth = await make({ name: 'auth-service', owner: 'identity', version: '3.1.0', tier: 'tier-1', description: 'Login and token issuing', dependencies: [usersDb._id, redis._id] });
  const gateway = await make({ name: 'api-gateway', owner: 'platform', version: '1.9.2', tier: 'tier-1', description: 'Public entry point that routes traffic', dependencies: [auth._id] });
  const notify = await make({ name: 'notification-worker', owner: 'growth', version: '0.8.3', tier: 'tier-3', description: 'Sends order emails and push notifications', dependencies: [redis._id] });
  return { ordersDb, usersDb, redis, auth, gateway, notify };
}

async function createDeployments(s, actor) {
  const rows = [
    [s.auth, '3.0.4', 'success', 6], [s.gateway, '1.9.1', 'success', 5], [s.notify, '0.8.2', 'failed', 4],
    [s.notify, '0.8.3', 'success', 4], [s.auth, '3.1.0', 'success', 3], [s.gateway, '1.9.2', 'success', 1],
  ];
  await Deployment.insertMany(rows.map(([svc, version, status, days]) => ({
    service: svc._id, version, status, deployedBy: actor?._id, deployedByName: actor?.name || 'CI pipeline',
    notes: status === 'failed' ? 'Health check failed, rolled forward' : 'Routine release', deployedAt: ago(days, 2),
  })));
}

async function createHistory(s, actor) {
  const text = authLog();
  const parsed = analyzeLog(text);
  const upload = await LogUpload.create({
    fileName: 'auth-service.log', service: s.auth._id, sizeBytes: Buffer.byteLength(text), ...parsed,
    uploadedBy: actor?._id, uploadedByName: actor?.name || 'System', createdAt: ago(3),
  });
  const jwtGroup = upload.groups.find((g) => g.signature.includes('jwt'));
  await Incident.create({
    number: 1,
    title: 'Auth token validation errors after key rotation',
    description: 'Users were logged out and token verification failed after the JWT signing key was rotated.',
    severity: 'medium', status: 'resolved', service: s.auth._id, reporter: actor?._id,
    linkedLogGroups: jwtGroup ? [{ logUpload: upload._id, fingerprint: jwtGroup.fingerprint, signature: jwtGroup.signature, level: jwtGroup.level, count: jwtGroup.count }] : [],
    timeline: [
      { type: 'created', message: 'Incident created from auth-service error spike', actorName: 'Maya Engineer', at: ago(3, 2) },
      { type: 'status', message: 'Status changed open → investigating', actorName: 'Maya Engineer', at: ago(3, 1.5) },
      { type: 'note', message: 'Signing key was rotated at 09:00; auth-service still used the old public key.', actorName: 'Maya Engineer', at: ago(3, 1) },
      { type: 'resolution', message: 'Resolved: reloaded new key and restarted auth-service', actorName: 'Maya Engineer', at: ago(3, 0.5) },
    ],
    resolution: {
      rootCause: 'JWT signing key rotated without updating the auth-service verification key',
      fix: 'Reloaded the new public key from the secret store and restarted auth-service',
      preventiveActions: ['Rotate keys with an overlap window that accepts both old and new keys'],
      resolvedByName: 'Maya Engineer', resolvedAt: ago(3, 0.5),
    },
    createdAt: ago(3, 2),
  });
}

async function seedBaseline(actor) {
  const services = await createServices();
  await createDeployments(services, actor);
  await createHistory(services, actor);
  await recordActivity(actor, 'demo.seeded', 'system', null, 'Demo workspace seeded with 6 services, deployments and a past incident');
}

async function seedIfEmpty() {
  if (await Service.estimatedDocumentCount()) return;
  const engineer = await User.findOne({ role: 'engineer' });
  await seedBaseline(engineer);
}

async function resetDemo(actor) {
  await Promise.all([Service, Deployment, ConfigComparison, LogUpload, Incident, Activity].map((M) => M.deleteMany({})));
  await ensureDemoUsers();
  await seedBaseline(actor);
  await recordActivity(actor, 'demo.reset', 'system', null, `${actor.name} reset the demo workspace`);
}

module.exports = { ensureDemoUsers, seedIfEmpty, resetDemo };
