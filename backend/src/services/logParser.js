const { matchRule } = require('./knowledgeBase');
const { MAX_STORED_ENTRIES } = require('../config/constants');

const LEVEL_ALIASES = {
  FATAL: 'FATAL', CRITICAL: 'FATAL', CRIT: 'FATAL', EMERG: 'FATAL',
  ERROR: 'ERROR', ERR: 'ERROR', SEVERE: 'ERROR',
  WARN: 'WARN', WARNING: 'WARN',
  INFO: 'INFO', NOTICE: 'INFO',
  DEBUG: 'DEBUG', TRACE: 'DEBUG',
};

// "2026-01-10T10:00:00Z ERROR message", "[2026-01-10 10:00:00] [error] message", "... WARN - message"
const LINE_RE = /^\[?(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\]?\s+\[?([A-Za-z]+)\]?\s*[:|-]?\s*(.*)$/;

const normalizeLevel = (value) => LEVEL_ALIASES[String(value || '').toUpperCase()] || null;

function toDate(value) {
  if (!value) return null;
  const date = new Date(String(value).replace(',', '.'));
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseJsonLine(line) {
  try {
    const obj = JSON.parse(line);
    const level = normalizeLevel(obj.level || obj.severity);
    const message = obj.message || obj.msg;
    if (level && message) return { timestamp: toDate(obj.timestamp || obj.time || obj['@timestamp']), level, message: String(message) };
  } catch { /* not JSON, fall through */ }
  return null;
}

function parseLine(line, lineNo) {
  const text = line.trim();
  if (!text) return null;
  const json = text.startsWith('{') ? parseJsonLine(text) : null;
  if (json) return { lineNo, ...json, parsed: true };
  const match = LINE_RE.exec(text);
  const level = match && normalizeLevel(match[2]);
  if (level) return { lineNo, timestamp: toDate(match[1]), level, message: match[3].trim(), parsed: true };
  return { lineNo, timestamp: null, level: 'UNKNOWN', message: text, parsed: false };
}

// Replace the parts of a message that change between occurrences so similar errors share one fingerprint.
function fingerprint(message) {
  return message
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<uuid>')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '<ip>')
    .replace(/\b0x[0-9a-f]+\b/gi, '<hex>')
    .replace(/\b[0-9a-f]{16,}\b/gi, '<hash>')
    .replace(/\b(id|request[_-]?id|req[_-]?id|trace[_-]?id|session)([=:])\s*[^\s,)]+/gi, '$1$2<id>')
    .replace(/"[^"]*"|'[^']*'/g, '<str>')
    .replace(/\b\d+(?:\.\d+)?(?:ms|s|kb|mb|gb)?\b/gi, '<num>')
    .replace(/\b(?=[a-z]*\d)(?=\d*[a-z])[a-z0-9]{6,}\b/gi, '<id>')
    .replace(/\s+/g, ' ')
    .trim();
}

function groupEntries(entries) {
  const groups = new Map();
  for (const entry of entries) {
    if (!entry.parsed) continue;
    const signature = fingerprint(entry.message);
    const key = `${entry.level}|${signature}`;
    if (!groups.has(key)) {
      const rule = matchRule(entry.message);
      groups.set(key, {
        fingerprint: key, signature, level: entry.level, count: 0,
        firstSeen: entry.timestamp, lastSeen: entry.timestamp, sample: entry.message, lineNumbers: [],
        suggestion: rule && ['FATAL', 'ERROR', 'WARN'].includes(entry.level)
          ? { ruleId: rule.id, category: rule.category, cause: rule.cause, steps: rule.steps } : null,
      });
    }
    const group = groups.get(key);
    group.count += 1;
    if (group.lineNumbers.length < 20) group.lineNumbers.push(entry.lineNo);
    if (entry.timestamp && (!group.firstSeen || entry.timestamp < group.firstSeen)) group.firstSeen = entry.timestamp;
    if (entry.timestamp && (!group.lastSeen || entry.timestamp > group.lastSeen)) group.lastSeen = entry.timestamp;
  }
  const rank = { FATAL: 0, ERROR: 1, WARN: 2, INFO: 3, DEBUG: 4 };
  return [...groups.values()].sort((a, b) => rank[a.level] - rank[b.level] || b.count - a.count);
}

function analyzeLog(text) {
  const lines = text.split(/\r?\n/);
  const entries = lines.map((line, i) => parseLine(line, i + 1)).filter(Boolean);
  const levelCounts = { FATAL: 0, ERROR: 0, WARN: 0, INFO: 0, DEBUG: 0, UNKNOWN: 0 };
  entries.forEach((e) => { levelCounts[e.level] += 1; });
  const times = entries.map((e) => e.timestamp).filter(Boolean).sort((a, b) => a - b);
  const parsedCount = entries.filter((e) => e.parsed).length;
  return {
    totalLines: entries.length,
    parsedCount,
    unparsedCount: entries.length - parsedCount,
    levelCounts,
    timeRange: { from: times[0] || null, to: times[times.length - 1] || null },
    groups: groupEntries(entries),
    entries: entries.slice(0, MAX_STORED_ENTRIES),
  };
}

module.exports = { analyzeLog, parseLine, fingerprint, groupEntries };
