const { PREVENTIVE_ACTIONS } = require('./knowledgeBase');
const { scoreIncident } = require('./riskEngine');
const { blastRadius, idOf } = require('./impactAnalyzer');

// Which error categories a config change category can plausibly cause.
const RELATED = {
  connection: ['connectivity', 'timeout', 'dns', 'pool', 'application'],
  secret: ['auth'],
  security: ['tls', 'auth'],
  capacity: ['memory', 'pool', 'timeout'],
};

const ERROR_LEVELS = ['FATAL', 'ERROR', 'WARN'];

function findCorrelations(configs, groups) {
  const correlations = [];
  for (const config of configs) {
    for (const diff of config.differences.filter((d) => d.severity !== 'low')) {
      for (const group of groups) {
        const evidence = [];
        const newValue = diff.actual && !diff.sensitive ? String(diff.actual) : null;
        if (newValue && newValue.length >= 2 && group.sample.includes(newValue)) {
          evidence.push(`new value "${newValue}" of ${diff.key} appears in the error message`);
        }
        if (group.suggestion && (RELATED[diff.category] || []).includes(group.suggestion.category)) {
          evidence.push(`${diff.category} change matches ${group.suggestion.category} errors`);
        }
        if (evidence.length) correlations.push({ config: config.name, diff, group, evidence, strong: evidence.length > 1 || evidence[0].startsWith('new value') });
      }
    }
  }
  return correlations;
}

function rankCauses({ correlations, configs, groups, unhealthyDeps }) {
  const causes = [];
  for (const c of correlations.filter((x) => x.strong).slice(0, 3)) {
    causes.push({
      confidence: 'high',
      cause: `Configuration change to "${c.diff.key}" (${c.diff.expected ?? '—'} → ${c.diff.actual ?? 'removed'}) is causing "${c.group.signature}"`,
      evidence: [...c.evidence, `${c.group.count} occurrence(s) in logs`],
    });
  }
  for (const dep of unhealthyDeps) {
    causes.push({ confidence: 'medium', cause: `Dependency ${dep.name} is ${dep.status}`, evidence: ['Service graph shows this dependency as unhealthy'] });
  }
  const covered = new Set(causes.map((c) => c.cause));
  for (const g of groups.filter((x) => x.suggestion)) {
    if (causes.length >= 6) break;
    const text = g.suggestion.cause;
    if (covered.has(text)) continue;
    covered.add(text);
    causes.push({ confidence: correlations.length ? 'low' : 'medium', cause: text, evidence: [`"${g.signature}" × ${g.count}`] });
  }
  if (!causes.length && configs.some((c) => c.differences.some((d) => d.severity === 'high'))) {
    causes.push({ confidence: 'low', cause: 'High-severity configuration drift without matching errors', evidence: ['Linked comparison contains high-severity changes'] });
  }
  return causes;
}

function buildSteps({ correlations, configs, groups, unhealthyDeps, service }) {
  const steps = [];
  for (const c of correlations.filter((x) => x.strong)) {
    steps.push(`Restore "${c.diff.key}" to the expected value (${c.diff.expected ?? 'remove the key'}) and redeploy ${service ? service.name : 'the service'}`);
  }
  for (const dep of unhealthyDeps) steps.push(`Check health and logs of dependency ${dep.name} (currently ${dep.status})`);
  for (const config of configs) {
    for (const d of config.differences.filter((x) => x.severity === 'high').slice(0, 3)) {
      steps.push(`Review ${d.type} key "${d.key}" in "${config.name}": ${d.reason.toLowerCase()}`);
    }
  }
  for (const g of groups) (g.suggestion?.steps || []).forEach((s) => steps.push(s));
  steps.push('Record findings in the incident timeline and confirm error rates drop after the fix');
  return [...new Set(steps)].slice(0, 10);
}

function analyzeIncident({ incident, configs = [], logGroups = [], services = [] }) {
  const groups = logGroups.filter((g) => ERROR_LEVELS.includes(g.level));
  const serviceId = incident.service ? idOf(incident.service) : null;
  const service = services.find((s) => idOf(s) === serviceId) || null;

  const affectedIds = serviceId ? blastRadius(services, serviceId) : [];
  const affectedServices = services.filter((s) => affectedIds.includes(idOf(s))).map((s) => ({ id: idOf(s), name: s.name, status: s.status }));
  const unhealthyDeps = service ? (service.dependencies || []).filter((d) => d.status && d.status !== 'healthy') : [];

  const correlations = findCorrelations(configs, groups);
  const errorCount = groups.reduce((sum, g) => sum + g.count, 0);
  const maxConfigRisk = Math.max(0, ...configs.map((c) => c.riskScore || 0));
  const risk = scoreIncident({
    severity: incident.severity, maxConfigRisk, errorCount,
    affectedCount: affectedServices.length + (service && service.status !== 'healthy' ? 1 : 0),
    correlated: correlations.some((c) => c.strong),
  });

  const categories = new Set([
    ...configs.flatMap((c) => c.differences.filter((d) => d.severity !== 'low').map((d) => d.category)),
    ...groups.map((g) => g.suggestion?.category).filter(Boolean),
  ]);
  const preventiveActions = [...categories].map((c) => PREVENTIVE_ACTIONS[c]).filter(Boolean);
  preventiveActions.push('Document this incident and its fix so the next on-call engineer can reuse it');

  const likelyCauses = rankCauses({ correlations, configs, groups, unhealthyDeps });
  const findings = [
    `${configs.length} configuration comparison(s) linked with ${configs.reduce((s, c) => s + c.differences.length, 0)} difference(s)`,
    `${groups.length} error group(s) linked covering ${errorCount} log line(s)`,
    service ? `Primary service ${service.name} is ${service.status}; ${affectedServices.length} dependent service(s) potentially affected` : 'No primary service linked',
  ];
  const top = likelyCauses[0];
  const summary = top
    ? `${incident.title}: most likely cause — ${top.cause} (${top.confidence} confidence). Risk ${risk.score}/100 (${risk.level}). ${affectedServices.length} downstream service(s) may be affected.`
    : `${incident.title}: not enough linked evidence yet. Link configuration comparisons and error groups to get a root-cause analysis.`;

  return {
    risk,
    summary,
    findings,
    likelyCauses,
    troubleshootingSteps: buildSteps({ correlations, configs, groups, unhealthyDeps, service }),
    preventiveActions: [...new Set(preventiveActions)],
    affectedServices,
    correlations: correlations.map((c) => ({ config: c.config, key: c.diff.key, signature: c.group.signature, evidence: c.evidence, strong: c.strong })),
  };
}

module.exports = { analyzeIncident, findCorrelations };
