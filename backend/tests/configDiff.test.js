const test = require('node:test');
const assert = require('node:assert');
const { compareConfigs, detectFormat } = require('../src/services/configDiff');
const { scoreConfig } = require('../src/services/riskEngine');

test('detects formats', () => {
  assert.equal(detectFormat('{"a":1}'), 'json');
  assert.equal(detectFormat('DB_HOST=x\nDB_PORT=1'), 'env');
  assert.equal(detectFormat('db:\n  port: 1'), 'yaml');
});

test('finds added, removed and modified keys with severity', () => {
  const expected = JSON.stringify({ database: { port: 5432, host: 'db' }, feature: false, old: 1 });
  const actual = JSON.stringify({ database: { port: 5433, host: 'db' }, feature: true, logging: 'debug' });
  const { differences, summary } = compareConfigs(expected, actual);
  assert.deepEqual(summary, { added: 1, removed: 1, modified: 2, unchanged: 1 });
  const port = differences.find((d) => d.key === 'database.port');
  assert.equal(port.severity, 'high');
  assert.equal(port.expected, '5432');
  assert.equal(port.actual, '5433');
  assert.equal(differences[0].severity, 'high');
});

test('masks secrets and supports .env', () => {
  const { differences } = compareConfigs('DB_PASSWORD=a\nREPLICAS=3', 'DB_PASSWORD=b\nREPLICAS=0', 'env');
  const secret = differences.find((d) => d.key === 'DB_PASSWORD');
  assert.equal(secret.sensitive, true);
  assert.equal(secret.actual, '••••••');
  assert.equal(differences.find((d) => d.key === 'REPLICAS').severity, 'high');
});

test('rejects invalid input with a 422 error', () => {
  assert.throws(() => compareConfigs('{bad json', '{}', 'json'), (err) => err.status === 422);
});

test('risk score is weighted and capped', () => {
  assert.deepEqual(scoreConfig([]), { score: 0, level: 'none' });
  assert.equal(scoreConfig([{ severity: 'high' }, { severity: 'low' }]).score, 34);
  assert.equal(scoreConfig(Array(5).fill({ severity: 'high' })).score, 100);
});
