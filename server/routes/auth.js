const router = require('express').Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { sign, requireAuth } = require('../middleware/auth');
const { sendEmail } = require('../utils/mailer');

const RESET_MINUTES = 30;
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
// Never built from the request's Host header, which an attacker can fake.
const siteUrl = () =>
  (process.env.CLIENT_URL || (process.env.NODE_ENV === 'production' ? 'https://www.careerthunai.com' : 'http://localhost:5173')).replace(/\/+$/, '');

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role, counsellor: u.counsellor });

router.post('/register', async (req, res) => {
  const { name, email, phone, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10) return res.status(400).json({ error: 'Enter a 10-digit mobile number' });
  if (await User.findOne({ email: email.toLowerCase() })) {
    return res.status(409).json({ error: 'This email is already registered. Please log in.' });
  }
  const user = await User.create({
    name,
    email,
    phone: digits,
    passwordHash: await bcrypt.hash(password, 10),
    role: 'student',
  });
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = email && (await User.findOne({ email: String(email).toLowerCase() }));
  if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  res.json({ token: sign(user), user: publicUser(user) });
});

// The answer is the same whether or not the email is registered.
router.post('/forgot', async (req, res) => {
  const email = String((req.body || {}).email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'Enter your email' });
  const token = crypto.randomBytes(32).toString('hex');
  const user = await User.findOneAndUpdate(
    { email },
    { resetTokenHash: sha256(token), resetExpires: new Date(Date.now() + RESET_MINUTES * 60000) },
    { returnDocument: 'after' }
  );
  if (user) {
    // The token is after "#", so it does not appear in server logs.
    const text =
      `Hi ${user.name},\n\nOpen this link to set a new password:\n${siteUrl()}/reset-password#${token}\n\n` +
      `It works once and expires in ${RESET_MINUTES} minutes. If you did not ask for this, ignore this email.\n\nCareerthunai`;
    sendEmail({ to: user.email, subject: 'Reset your Careerthunai password', text }).catch((e) =>
      console.error('reset email failed:', e.message)
    );
  }
  res.json({ ok: true });
});

router.post('/reset', async (req, res) => {
  const { token, password } = req.body || {};
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  // One atomic update, so a link cannot be used twice.
  const user = await User.findOneAndUpdate(
    { resetTokenHash: sha256(String(token || '')), resetExpires: { $gt: new Date() } },
    { $set: { passwordHash, passwordChangedAt: new Date() }, $unset: { resetTokenHash: 1, resetExpires: 1 } }
  );
  if (!user) return res.status(400).json({ error: 'This link is invalid or has expired. Please ask for a new one.' });
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;
