require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set');
  process.env.JWT_SECRET = 'dev-secret-change-me';
}

const { startReminders } = require('./utils/reminders');
const { isMock } = require('./utils/razorpay');
const { rateLimit } = require('./utils/rateLimit');

async function connect() {
  let uri = process.env.MONGO_URI;
  if (!uri) {
    if (process.env.NODE_ENV === 'production') throw new Error('MONGO_URI must be set');
    // Local testing without installing MongoDB.
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mem = await MongoMemoryServer.create();
    uri = mem.getUri('careerthunai');
    console.log('Using temporary in-memory MongoDB (data is lost on restart). Set MONGO_URI to keep data.');
    process.env.USING_MEMORY_DB = '1';
  }
  await mongoose.connect(uri);
}

async function main() {
  await connect();
  if (process.env.USING_MEMORY_DB) await require('./seed').run();

  const app = express();
  // Behind a host or proxy (Render, Railway, Nginx) so req.ip is the real visitor.
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(cors({ origin: process.env.CLIENT_URL || true }));

  // Razorpay webhook needs the raw body, so it goes before express.json().
  app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '200kb' }), require('./routes/webhook').handler);

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true, demoPayments: isMock }));
  // Failed attempts only: 8 per IP and email (stops password guessing on one account without
  // locking out everyone on a shared network), plus 60 per IP as a backstop.
  const perAccount = rateLimit({ maxFailures: 8, keyOf: (req) => `${req.ip}|${String(req.body?.email || '').toLowerCase()}` });
  const perIp = rateLimit({ maxFailures: 60 });
  app.post('/api/auth/login', perIp, perAccount);
  app.post('/api/auth/register', perIp);
  // Every request counts here, so nobody can flood an inbox or use up the email quota.
  const forgotPerEmail = rateLimit({ maxFailures: 3, countAll: true, keyOf: (req) => String(req.body?.email || '').trim().toLowerCase() });
  const forgotPerIp = rateLimit({ maxFailures: 20, countAll: true });
  app.post('/api/auth/forgot', forgotPerIp, forgotPerEmail);
  app.post('/api/auth/reset', perIp);
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/public', require('./routes/public'));
  app.use('/api/bookings', require('./routes/bookings'));
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api/counsellor', require('./routes/counsellor'));

  // Serve the built React app when it exists (single-server deployment).
  const dist = path.join(__dirname, '..', 'client', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((err, req, res, next) => {
    console.error(err);
    if (err.status) return res.status(err.status).json({ error: err.message });
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  startReminders();
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`Careerthunai API on http://localhost:${port}${isMock ? ' (demo payments)' : ''}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
