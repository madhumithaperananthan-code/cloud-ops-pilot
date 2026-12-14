const { Schema, model } = require('mongoose');
const { ENVIRONMENTS, SERVICE_STATUSES, SERVICE_TIERS } = require('../config/constants');

const serviceSchema = new Schema({
  name: { type: String, required: true, trim: true, lowercase: true },
  environment: { type: String, enum: ENVIRONMENTS, required: true },
  owner: { type: String, required: true, trim: true },
  status: { type: String, enum: SERVICE_STATUSES, default: 'healthy' },
  version: { type: String, required: true },
  tier: { type: String, enum: SERVICE_TIERS, default: 'tier-2' },
  description: { type: String, default: '' },
  // Services this service calls / needs in order to work.
  dependencies: [{ type: Schema.Types.ObjectId, ref: 'Service' }],
  lastStatusChange: { type: Date, default: Date.now },
}, { timestamps: true });

serviceSchema.index({ name: 1, environment: 1 }, { unique: true });

module.exports = model('Service', serviceSchema);
