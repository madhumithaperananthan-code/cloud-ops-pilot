const mongoose = require('mongoose');

// Global JSON shape: expose `id`, hide `_id`, `__v` and credential fields.
mongoose.plugin((schema) => {
  schema.set('toJSON', {
    virtuals: true,
    versionKey: false,
    transform: (_doc, ret) => {
      if (ret._id) ret.id = String(ret._id);
      delete ret._id;
      delete ret.passwordHash;
      delete ret.failedLoginAttempts;
      delete ret.lockUntil;
      return ret;
    },
  });
});

module.exports = {
  User: require('./User'),
  Service: require('./Service'),
  Deployment: require('./Deployment'),
  ConfigComparison: require('./ConfigComparison'),
  LogUpload: require('./LogUpload'),
  Incident: require('./Incident'),
  Activity: require('./Activity'),
};
