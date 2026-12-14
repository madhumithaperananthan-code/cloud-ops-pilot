const { Activity } = require('../models');

async function recordActivity(actor, action, entityType, entityId, message) {
  await Activity.create({
    actor: actor?._id, actorName: actor?.name || 'System', actorRole: actor?.role || 'system',
    action, entityType, entityId: entityId ? String(entityId) : undefined, message,
  });
}

module.exports = { recordActivity };
