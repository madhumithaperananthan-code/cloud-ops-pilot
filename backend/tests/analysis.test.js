const test = require('node:test');
const assert = require('node:assert');
const { buildImpact, wouldCreateCycle } = require('../src/services/impactAnalyzer');
const { analyzeIncident } = require('../src/services/incidentAnalyzer');
const { compareConfigs } = require('../src/services/configDiff');
const { analyzeLog } = require('../src/services/logParser');

const db = { _id: 'db', name: 'orders-db', status: 'down', dependencies: [] };
const api = { _id: 'api', name: 'orders-api', status: 'healthy', dependencies: [db] };
const gw = { _id: 'gw', name: 'gateway', status: 'healthy', dependencies: [api] };

test('unhealthy service marks all transitive dependents as affected', () => {
  const { impact } = buildImpact([db, api, gw]);
  assert.deepEqual([...impact.keys()].sort(), ['api', 'gw']);
  assert.deepEqual([...impact.get('gw')], ['orders-db']);
});

test('detects circular dependencies', () => {
  const graph = [{ id: 'a', deps: ['b'] }, { id: 'b', deps: [] }];
  assert.equal(wouldCreateCycle(graph, 'b', ['a']), true);
  assert.equal(wouldCreateCycle(graph, 'a', ['b']), false);
});

test('connected analysis correlates the port change with connection errors', () => {
  const diff = compareConfigs('{"database":{"port":5432}}', '{"database":{"port":5433}}');
  const configs = [{ name: 'orders config', riskScore: 30, ...diff }];
  const log = analyzeLog('2026-01-10T10:00:00Z ERROR connect ECONNREFUSED orders-db:5433\n2026-01-10T10:01:00Z ERROR connect ECONNREFUSED orders-db:5433');
  const result = analyzeIncident({ incident: { title: 'Orders down', severity: 'critical', service: 'api' }, configs, logGroups: log.groups, services: [db, api, gw] });
  assert.equal(result.likelyCauses[0].confidence, 'high');
  assert.match(result.likelyCauses[0].cause, /database\.port/);
  assert.ok(result.troubleshootingSteps[0].includes('5432'));
  assert.deepEqual(result.affectedServices.map((s) => s.name), ['gateway']);
  assert.ok(result.risk.score >= 60);
});
