const { Schema, model } = require('mongoose');
const { SEVERITIES, INCIDENT_STATUSES } = require('../config/constants');

const timelineSchema = new Schema({
  type: { type: String, enum: ['created', 'status', 'assignment', 'severity', 'note', 'link', 'resolution', 'ai', 'update'] },
  message: String,
  actorName: String,
  at: { type: Date, default: Date.now },
}, { _id: false });

const linkedGroupSchema = new Schema({
  logUpload: { type: Schema.Types.ObjectId, ref: 'LogUpload' },
  fingerprint: String,
  signature: String,
  level: String,
  count: Number,
}, { _id: false });

const incidentSchema = new Schema({
  number: { type: Number, required: true, unique: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  severity: { type: String, enum: SEVERITIES, required: true },
  status: { type: String, enum: INCIDENT_STATUSES, default: 'open', index: true },
  service: { type: Schema.Types.ObjectId, ref: 'Service', default: null },
  assignee: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  reporter: { type: Schema.Types.ObjectId, ref: 'User' },
  linkedConfigs: [{ type: Schema.Types.ObjectId, ref: 'ConfigComparison' }],
  linkedLogGroups: [linkedGroupSchema],
  timeline: [timelineSchema],
  resolution: {
    rootCause: String,
    fix: String,
    preventiveActions: [String],
    resolvedByName: String,
    resolvedAt: Date,
  },
  aiSummary: { text: String, generatedAt: Date },
}, { timestamps: true });

module.exports = model('Incident', incidentSchema);
