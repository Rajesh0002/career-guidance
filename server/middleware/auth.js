const jwt = require('jsonwebtoken');
const User = require('../models/User');

function sign(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in' });
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Session expired, please log in again' });
  }
  const user = await User.findById(payload.id);
  if (!user) return res.status(401).json({ error: 'Account not found' });
  if (user.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
    return res.status(401).json({ error: 'Password was changed, please log in again' });
  }
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  next();
}

function requireStudent(req, res, next) {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Students only' });
  next();
}

function requireCounsellor(req, res, next) {
  if (req.user.role !== 'counsellor' || !req.user.counsellor) return res.status(403).json({ error: 'Counsellors only' });
  next();
}

module.exports = { sign, requireAuth, requireAdmin, requireStudent, requireCounsellor };
