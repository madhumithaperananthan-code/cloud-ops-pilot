// Deterministic rule base shared by the log parser and the incident analyzer.
const ERROR_RULES = [
  {
    id: 'pool-exhausted', category: 'pool',
    pattern: /too many connections|pool (is )?exhausted|connection pool|remaining connection slots|0 available connections/i,
    cause: 'The connection pool is exhausted — the service opens more connections than the dependency allows.',
    steps: ['Compare pool size settings with the database max_connections', 'Look for connection leaks (connections not released)', 'Check for a recent traffic spike or slow queries holding connections'],
  },
  {
    id: 'conn-refused', category: 'connectivity',
    pattern: /econnrefused|connection refused|could not connect|failed to connect|connect failed/i,
    cause: 'The target dependency is unreachable — wrong host/port configured, or the dependency is down.',
    steps: ['Verify the configured host and port of the dependency', 'Confirm the dependency is running and listening on that port', 'Review recent configuration changes to connection settings'],
  },
  {
    id: 'timeout', category: 'timeout',
    pattern: /etimedout|timed out|timeout|deadline exceeded/i,
    cause: 'Requests to a dependency are timing out — network latency, overload or too-low timeout settings.',
    steps: ['Check latency and load of the dependency', 'Review timeout and retry settings', 'Look for network policy or firewall changes'],
  },
  {
    id: 'dns', category: 'dns',
    pattern: /enotfound|getaddrinfo|name resolution|unknown host|no such host/i,
    cause: 'A hostname cannot be resolved — typo in the host value or missing DNS record.',
    steps: ['Check the hostname spelling in configuration', 'Verify DNS / service discovery records exist', 'Test resolution from the affected host'],
  },
  {
    id: 'auth', category: 'auth',
    pattern: /unauthori[sz]ed|authentication failed|access denied|invalid credentials|permission denied|jwt|token (expired|invalid)|\b401\b|\b403\b/i,
    cause: 'Authentication is failing — credentials, keys or tokens are wrong, expired or were rotated.',
    steps: ['Verify the credentials/secrets loaded by the service', 'Check whether keys or passwords were recently rotated', 'Confirm token expiry and clock synchronisation'],
  },
  {
    id: 'memory', category: 'memory',
    pattern: /out of memory|\boom\b|heap|memory limit|oomkilled/i,
    cause: 'The process is running out of memory — a leak or memory limits set too low.',
    steps: ['Check memory limits versus actual usage', 'Look for memory growth over time (leak)', 'Review recent changes to memory or worker settings'],
  },
  {
    id: 'tls', category: 'tls',
    pattern: /certificate|ssl|tls|handshake/i,
    cause: 'TLS/SSL negotiation is failing — expired certificate or mismatched SSL settings.',
    steps: ['Check certificate expiry dates', 'Compare SSL/TLS settings between client and server', 'Verify the CA bundle used by the service'],
  },
  {
    id: 'disk', category: 'disk',
    pattern: /enospc|no space left|disk full|quota exceeded/i,
    cause: 'The disk is full — logs or data filled the volume.',
    steps: ['Check free disk space on the volume', 'Rotate or clean up logs', 'Increase volume size or add retention policies'],
  },
  {
    id: 'server-error', category: 'application',
    pattern: /internal server error|service unavailable|\b5\d\d\b|unhandled|exception|panic/i,
    cause: 'The application is returning server errors — usually a symptom of a failing dependency or a bug.',
    steps: ['Find the first error preceding the 5xx responses', 'Check health of downstream dependencies', 'Compare with the most recent deployment'],
  },
];

const PREVENTIVE_ACTIONS = {
  connection: 'Add an automated config drift check for connection settings before every deployment',
  secret: 'Manage secrets in a vault and automate rotation together with all consumers',
  security: 'Enforce security-related settings (SSL, auth, public access) with policy checks in CI',
  capacity: 'Load-test capacity settings (pool sizes, limits, replicas) before changing them in production',
  connectivity: 'Add a readiness probe that verifies dependency connectivity on startup',
  timeout: 'Alert on p95 latency of dependencies before timeouts start',
  dns: 'Validate hostnames against service discovery during deployment',
  auth: 'Alert on spikes of authentication failures',
  memory: 'Set memory alerts at 80% of the limit and track memory trends per release',
  pool: 'Monitor connection-pool utilisation and alert at 80%',
  tls: 'Monitor certificate expiry and alert 30 days in advance',
  disk: 'Alert on disk usage above 80% and enforce log retention',
  application: 'Add error-rate alerts per endpoint and canary deployments',
};

function matchRule(text) {
  return ERROR_RULES.find((rule) => rule.pattern.test(text)) || null;
}

module.exports = { ERROR_RULES, PREVENTIVE_ACTIONS, matchRule };
