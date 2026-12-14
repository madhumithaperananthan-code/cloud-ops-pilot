const { Schema, model } = require('mongoose');

const differenceSchema = new Schema({
  key: String,
  type: { type: String, enum: ['added', 'removed', 'modified'] },
  expected: String,
  actual: String,
  severity: { type: String, enum: ['high', 'medium', 'low'] },
  category: String,
  sensitive: Boolean,
  reason: String,
}, { _id: false });

const configComparisonSchema = new Schema({
  name: { type: String, required: true },
  service: { type: Schema.Types.ObjectId, ref: 'Service', default: null },
  format: { type: String, required: true },
  expectedRaw: { type: String, required: true },
  actualRaw: { type: String, required: true },
  differences: [differenceSchema],
  summary: { added: Number, removed: Number, modified: Number, unchanged: Number },
  riskScore: { type: Number, default: 0 },
  riskLevel: { type: String, default: 'none' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  createdByName: String,
}, { timestamps: true });

module.exports = model('ConfigComparison', configComparisonSchema);
