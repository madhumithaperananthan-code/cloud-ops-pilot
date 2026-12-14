const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const { recordActivity } = require('../services/activityService');

async function listUsers(_req, res) {
  res.json({ users: await User.find().sort({ createdAt: 1 }) });
}

async function listAssignable(_req, res) {
  res.json({ users: await User.find({ role: { $in: ['admin', 'engineer'] } }).select('name email role').sort({ name: 1 }) });
}

async function updateRole(req, res) {
  const { id } = req.valid.params;
  if (id === String(req.user._id)) throw ApiError.badRequest('You cannot change your own role');
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');
  const previous = user.role;
  user.role = req.body.role;
  await user.save();
  await recordActivity(req.user, 'user.role_changed', 'user', user._id, `${req.user.name} changed ${user.name}'s role from ${previous} to ${user.role}`);
  res.json({ user });
}

module.exports = { listUsers, listAssignable, updateRole };
