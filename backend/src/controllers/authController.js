const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const { recordActivity } = require('../services/activityService');
const { MAX_LOGIN_ATTEMPTS, LOCK_MINUTES } = require('../config/constants');

const signToken = (user) => jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

async function register(req, res) {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists');
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10), role: 'reviewer' });
  await recordActivity(user, 'user.registered', 'user', user._id, `${user.name} signed up (reviewer)`);
  res.status(201).json({ token: signToken(user), user });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash +failedLoginAttempts +lockUntil');
  if (user?.lockUntil && user.lockUntil > new Date()) {
    const minutes = Math.ceil((user.lockUntil - Date.now()) / 60000);
    throw new ApiError(429, 'ACCOUNT_LOCKED', `Too many failed attempts. Try again in ${minutes} minute(s).`);
  }
  const valid = user && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) {
    if (user) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60000);
        user.failedLoginAttempts = 0;
      }
      await user.save();
    }
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  await user.save();
  await recordActivity(user, 'user.login', 'user', user._id, `${user.name} signed in`);
  res.json({ token: signToken(user), user });
}

function me(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, me };
