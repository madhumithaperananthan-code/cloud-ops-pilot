const { Schema, model } = require('mongoose');

const suggestionSchema = new Schema({ ruleId: String, category: String, cause: String, steps: [String] }, { _id: false });

const groupSchema = new Schema({
  fingerprint: String,
  signature: String,
  level: String,
  count: Number,
  firstSeen: Date,
  lastSeen: Date,
  sample: String,
  lineNumbers: [Number],
  suggestion: suggestionSchema,
}, { _id: false });

const entrySchema = new Schema({
  lineNo: Number,
  timestamp: Date,
  level: String,
  message: String,
  parsed: Boolean,
}, { _id: false });

const logUploadSchema = new Schema({
  fileName: { type: String, required: true },
  service: { type: Schema.Types.ObjectId, ref: 'Service', default: null },
  sizeBytes: Number,
  totalLines: Number,
  parsedCount: Number,
  unparsedCount: Number,
  levelCounts: { type: Schema.Types.Mixed, default: {} },
  timeRange: { from: Date, to: Date },
  groups: [groupSchema],
  entries: { type: [entrySchema], select: false },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  uploadedByName: String,
}, { timestamps: true });

module.exports = model('LogUpload', logUploadSchema);
