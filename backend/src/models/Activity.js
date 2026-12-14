const { Schema, model } = require('mongoose');

const activitySchema = new Schema({
  actor: { type: Schema.Types.ObjectId, ref: 'User' },
  actorName: { type: String, required: true },
  actorRole: String,
  action: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: String,
  message: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

activitySchema.index({ createdAt: -1 });

module.exports = model('Activity', activitySchema);
