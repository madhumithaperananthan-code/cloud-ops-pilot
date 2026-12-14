const yaml = require('js-yaml');
const ApiError = require('../utils/ApiError');

const KEY_RULES = [
  { category: 'secret', severity: 'high', pattern: /(password|passwd|secret|token|api[_-]?key|private[_-]?key|credential)/i, reason: 'Credential or secret changed' },
  { category: 'connection', severity: 'high', pattern: /(host|port|url|uri|endpoint|dsn|address|connection|(^|[._-])(db|database)([._-]|$))/i, reason: 'Connection setting changed — services may fail to reach each other' },
  { category: 'security', severity: 'medium', pattern: /(ssl|tls|auth|cors|public|encrypt|firewall|allow)/i, reason: 'Security-related setting changed' },
  { category: 'capacity', severity: 'medium', pattern: /(replica|timeout|memory|cpu|limit|pool|max|min|retry|retries|worker|thread)/i, reason: 'Capacity or resilience setting changed' },
];

function detectFormat(raw) {
  const text = raw.trim();
  if (text.startsWith('{') || text.startsWith('[')) return 'json';
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
  if (lines.length && lines.every((l) => /^(export\s+)?[A-Za-z_][A-Za-z0-9_.]*\s*=/.test(l.trim()))) return 'env';
  return 'yaml';
}

function parseEnv(raw) {
  const out = {};
  raw.split(/\r?\n/).forEach((line, i) => {
    const text = line.trim();
    if (!text || text.startsWith('#')) return;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s*=\s*(.*)$/.exec(text);
    if (!match) throw new Error(`line ${i + 1} is not in KEY=VALUE format`);
    out[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  });
  return out;
}

function parseConfig(raw, format, side) {
  let value;
  try {
    if (format === 'json') value = JSON.parse(raw);
    else if (format === 'env') value = parseEnv(raw);
    else value = yaml.load(raw);
  } catch (err) {
    throw ApiError.unprocessable(`The ${side} configuration is not valid ${format.toUpperCase()}: ${err.message.split('\n')[0]}`, [{ field: side, message: err.message.split('\n')[0] }]);
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw ApiError.unprocessable(`The ${side} configuration must be a key/value object`, [{ field: side, message: 'Must be a key/value object' }]);
  }
  return value;
}

// { a: { b: 1 } } -> { 'a.b': 1 }
function flatten(obj, prefix = '', out = {}) {
  if (obj !== null && typeof obj === 'object' && Object.keys(obj).length) {
    for (const [key, val] of Object.entries(obj)) flatten(val, prefix ? `${prefix}.${key}` : key, out);
  } else if (prefix) {
    out[prefix] = obj;
  }
  return out;
}

const display = (v) => (v === undefined ? null : typeof v === 'string' ? v : JSON.stringify(v));

function classify(key, type, actual) {
  const rule = KEY_RULES.find((r) => r.pattern.test(key));
  let severity = rule ? rule.severity : 'low';
  let reason = rule ? rule.reason : 'General setting changed';
  if (rule?.category === 'capacity' && (actual === 0 || actual === '0')) {
    severity = 'high';
    reason = 'Capacity setting reduced to zero';
  }
  if (rule?.category === 'security' && (actual === false || actual === 'false' || actual === '*')) {
    severity = 'high';
    reason = 'Security protection disabled or opened up';
  }
  if (type === 'removed' && severity === 'low') severity = 'medium';
  return { severity, category: rule ? rule.category : 'general', sensitive: rule?.category === 'secret', reason };
}

function compareConfigs(expectedRaw, actualRaw, format = 'auto') {
  const resolved = format === 'auto' ? detectFormat(expectedRaw) : format;
  const expected = flatten(parseConfig(expectedRaw, resolved, 'expected'));
  const actual = flatten(parseConfig(actualRaw, resolved, 'actual'));
  const keys = [...new Set([...Object.keys(expected), ...Object.keys(actual)])].sort();

  const differences = [];
  let unchanged = 0;
  for (const key of keys) {
    const inExpected = key in expected;
    const inActual = key in actual;
    let type = null;
    if (!inExpected) type = 'added';
    else if (!inActual) type = 'removed';
    else if (display(expected[key]) !== display(actual[key])) type = 'modified';
    if (!type) { unchanged += 1; continue; }
    const meta = classify(key, type, actual[key]);
    const mask = (v) => (meta.sensitive && v !== null ? '••••••' : v);
    differences.push({ key, type, expected: mask(display(expected[key])), actual: mask(display(actual[key])), ...meta });
  }

  const order = { high: 0, medium: 1, low: 2 };
  differences.sort((a, b) => order[a.severity] - order[b.severity] || a.key.localeCompare(b.key));
  const count = (t) => differences.filter((d) => d.type === t).length;
  return { format: resolved, differences, summary: { added: count('added'), removed: count('removed'), modified: count('modified'), unchanged } };
}

module.exports = { compareConfigs, detectFormat, flatten, parseEnv, classify };
