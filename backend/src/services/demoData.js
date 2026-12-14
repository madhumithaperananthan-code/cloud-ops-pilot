// Sample data for the "database port changed" demo story. Timestamps are generated relative to now.
const iso = (d) => d.toISOString();
const reqId = () => Math.random().toString(16).slice(2, 10);

const expectedConfig = JSON.stringify({
  service: 'orders-api',
  server: { port: 8080, workers: 4 },
  database: { host: 'orders-db', port: 5432, name: 'orders', pool: { max: 20 }, ssl: true },
  cache: { host: 'redis-cache', ttlSeconds: 300 },
  features: { newCheckout: false },
}, null, 2);

const actualConfig = JSON.stringify({
  service: 'orders-api',
  server: { port: 8080, workers: 4 },
  database: { host: 'orders-db', port: 5433, name: 'orders', pool: { max: 20 }, ssl: true },
  cache: { host: 'redis-cache', ttlSeconds: 300 },
  features: { newCheckout: true },
  logging: { level: 'debug' },
}, null, 2);

function ordersLog(now = new Date()) {
  const start = now.getTime() - 90 * 60000;
  const at = (min) => iso(new Date(start + min * 60000));
  const lines = [
    `${at(0)} INFO orders-api v2.4.1 starting on port 8080`,
    `${at(0.2)} INFO Loaded configuration from /etc/orders-api/config.json`,
    `${at(0.3)} INFO Connecting to database orders-db:5433`,
  ];
  for (let i = 0; i < 24; i += 1) {
    const m = 1 + i * 2.5;
    lines.push(`${at(m)} ERROR Database connection failed: connect ECONNREFUSED orders-db:5433 (attempt ${(i % 5) + 1}, request id=${reqId()})`);
    if (i % 2 === 0) lines.push(`${at(m + 0.4)} ERROR POST /api/orders 503 Service Unavailable - upstream database unavailable (${120 + i * 7}ms)`);
    if (i % 4 === 0) lines.push(`${at(m + 0.8)} WARN Readiness check /ready failed after ${1000 + i * 31}ms`);
    if (i % 6 === 0) lines.push('    at TCPConnectWrap.afterConnect [as oncomplete] (node:net:1595:16)');
    if (i % 3 === 0) lines.push(`${at(m + 1)} INFO GET /health 200 (${3 + i}ms)`);
  }
  lines.push(`${at(70)} WARN Retry budget exhausted for orders-db, circuit breaker OPEN`);
  lines.push(`${at(71)} FATAL Unable to serve orders: database pool has 0 available connections`);
  return `${lines.join('\n')}\n`;
}

function authLog(now = new Date()) {
  const lines = [];
  for (let day = 6; day >= 1; day -= 1) {
    const base = now.getTime() - day * 86400000;
    const at = (h) => iso(new Date(base + h * 3600000));
    lines.push(`${at(1)} INFO auth-service health OK`);
    for (let i = 0; i < (day % 3) + 2; i += 1) lines.push(`${at(2 + i)} WARN Redis latency ${180 + i * 23}ms above threshold 150ms`);
    for (let i = 0; i < (day === 3 ? 9 : day % 2 + 1); i += 1) lines.push(`${at(4 + i * 0.3)} ERROR Token verification failed for user id=${1000 + i}: jwt signature invalid`);
  }
  return `${lines.join('\n')}\n`;
}

const SAMPLE_FILES = {
  'expected-config.json': () => expectedConfig,
  'actual-config.json': () => actualConfig,
  'orders-api.log': () => ordersLog(),
};

module.exports = { expectedConfig, actualConfig, ordersLog, authLog, SAMPLE_FILES };
