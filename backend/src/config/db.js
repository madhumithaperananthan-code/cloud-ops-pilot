const mongoose = require('mongoose');
const env = require('./env');

async function connectDB() {
  await mongoose.connect(env.mongoUrl, { dbName: env.dbName });
  console.log(`[db] connected to ${env.dbName}`);
}

module.exports = { connectDB };
