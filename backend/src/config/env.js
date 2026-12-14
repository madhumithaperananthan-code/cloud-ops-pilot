const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const required = ['MONGO_URL', 'DB_NAME', 'NODE_PORT', 'JWT_SECRET', 'JWT_EXPIRES_IN', 'CORS_ORIGINS'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}`);

module.exports = {
  mongoUrl: process.env.MONGO_URL,
  dbName: process.env.DB_NAME,
  port: Number(process.env.NODE_PORT),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN,
  corsOrigins: process.env.CORS_ORIGINS === '*' ? '*' : process.env.CORS_ORIGINS.split(','),
  // Optional: AI summaries are disabled when the bridge is not configured.
  llmBridgeUrl: process.env.LLM_BRIDGE_URL || null,
  bridgeSecret: process.env.BRIDGE_SECRET || null,
  demoUsers: [
    { name: 'Asha Admin', role: 'admin', email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
    { name: 'Maya Engineer', role: 'engineer', email: process.env.ENGINEER_EMAIL, password: process.env.ENGINEER_PASSWORD },
    { name: 'Ravi Reviewer', role: 'reviewer', email: process.env.REVIEWER_EMAIL, password: process.env.REVIEWER_PASSWORD },
  ].filter((u) => u.email && u.password),
};
