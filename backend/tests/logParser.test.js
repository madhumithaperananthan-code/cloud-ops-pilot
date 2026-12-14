const test = require('node:test');
const assert = require('node:assert');
const { analyzeLog, fingerprint, parseLine } = require('../src/services/logParser');

test('parses timestamp, level and message', () => {
  const e = parseLine('2026-01-10T10:00:00Z ERROR connect ECONNREFUSED orders-db:5433', 1);
  assert.equal(e.level, 'ERROR');
  assert.equal(e.parsed, true);
  assert.equal(e.message, 'connect ECONNREFUSED orders-db:5433');
  assert.ok(e.timestamp instanceof Date);
});

test('parses bracketed and JSON lines, keeps unknown lines as unparsed', () => {
  assert.equal(parseLine('[2026-01-10 10:00:00] [warning] slow query', 1).level, 'WARN');
  assert.equal(parseLine('{"level":"error","message":"boom","time":"2026-01-10T10:00:00Z"}', 2).level, 'ERROR');
  const raw = parseLine('    at Socket.connect (net.js:1)', 3);
  assert.equal(raw.parsed, false);
  assert.equal(raw.level, 'UNKNOWN');
});

test('fingerprint ignores ids, numbers and ips', () => {
  const a = fingerprint('Request id=ab12cd34ef56ab78 from 10.0.0.1 failed after 120ms (attempt 3)');
  const b = fingerprint('Request id=ffee99887766aa55 from 10.0.0.9 failed after 98ms (attempt 1)');
  assert.equal(a, b);
});

test('groups similar errors and suggests a cause', () => {
  const log = [
    '2026-01-10T10:00:00Z ERROR connect ECONNREFUSED orders-db:5433 (attempt 1)',
    '2026-01-10T10:01:00Z ERROR connect ECONNREFUSED orders-db:5433 (attempt 2)',
    '2026-01-10T10:02:00Z INFO healthy',
  ].join('\n');
  const result = analyzeLog(log);
  const group = result.groups.find((g) => g.level === 'ERROR');
  assert.equal(group.count, 2);
  assert.equal(group.suggestion.category, 'connectivity');
  assert.equal(result.levelCounts.ERROR, 2);
  assert.equal(result.levelCounts.INFO, 1);
});
