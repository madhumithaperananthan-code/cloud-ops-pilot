const DIFF_WEIGHTS = { high: 30, medium: 12, low: 4 };
const SEVERITY_BASE = { critical: 40, high: 30, medium: 20, low: 10 };

function levelFor(score) {
  if (score >= 70) return 'critical';
  if (score >= 40) return 'high';
  if (score >= 15) return 'medium';
  return 'low';
}

// Config risk: sum of weighted differences, capped at 100.
function scoreConfig(differences) {
  if (!differences.length) return { score: 0, level: 'none' };
  const score = Math.min(100, differences.reduce((sum, d) => sum + DIFF_WEIGHTS[d.severity], 0));
  return { score, level: levelFor(score) };
}

// Incident risk combines declared severity, config risk, error volume, blast radius and correlation.
function scoreIncident({ severity, maxConfigRisk = 0, errorCount = 0, affectedCount = 0, correlated = false }) {
  const parts = {
    severity: SEVERITY_BASE[severity] || 10,
    config: Math.round(maxConfigRisk * 0.25),
    errors: Math.min(20, Math.round(Math.log2(errorCount + 1) * 4)),
    impact: Math.min(15, affectedCount * 5),
    correlation: correlated ? 10 : 0,
  };
  const score = Math.min(100, Object.values(parts).reduce((a, b) => a + b, 0));
  return { score, level: levelFor(score), breakdown: parts };
}

module.exports = { scoreConfig, scoreIncident, levelFor, DIFF_WEIGHTS };
