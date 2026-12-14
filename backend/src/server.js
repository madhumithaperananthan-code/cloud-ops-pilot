const env = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');
const { ensureDemoUsers, seedIfEmpty } = require('./services/seedService');

async function start() {
  await connectDB();
  await ensureDemoUsers();
  await seedIfEmpty();
  app.listen(env.port, '0.0.0.0', () => console.log(`[api] OpsPilot API listening on :${env.port}`));
}

start().catch((err) => {
  console.error('[api] failed to start', err);
  process.exit(1);
});
