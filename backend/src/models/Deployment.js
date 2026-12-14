const { Schema, model } = require('mongoose');
const { DEPLOYMENT_STATUSES } = require('../config/constants');

const deploymentSchema = new Schema({
  service: { type: Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
  version: { type: String, required: true },
  status: { type: String, enum: DEPLOYMENT_STATUSES, default: 'success' },
  notes: { type: String, default: '' },
  deployedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  deployedByName: { type: String, required: true },
  deployedAt: { type: Date, default: Date.now, index: true },
});

module.exports = model('Deployment', deploymentSchema);
