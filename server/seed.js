// Creates the admin account, settings and sample counsellors with slots.
// Run once against a real database:  node seed.js
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('./models/User');
const Counsellor = require('./models/Counsellor');
const Slot = require('./models/Slot');
const Setting = require('./models/Setting');
const { fromIST } = require('./utils/time');

async function run() {
  const email = (process.env.ADMIN_EMAIL || 'admin@careerthunai.example').toLowerCase();
  if (process.env.NODE_ENV === 'production' && (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 8)) {
    throw new Error('Set ADMIN_PASSWORD (at least 8 characters) in .env before seeding in production');
  }
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  if (!(await User.findOne({ email }))) {
    await User.create({ name: 'Admin', email, phone: '', passwordHash: await bcrypt.hash(password, 10), role: 'admin' });
    console.log(`Admin created: ${email} / ${process.env.ADMIN_PASSWORD ? '(from ADMIN_PASSWORD)' : password}`);
  }

  const s = await Setting.get();
  if (!s.cancelContact) {
    s.cancelContact = '+91 90000 00000, help@careerthunai.example';
    await s.save();
  }

  if (!(await Counsellor.countDocuments())) {
    const list = await Counsellor.insertMany([
      { name: 'Sangeetha K.', topic: 'Engineering and IT careers', meetLink: 'https://meet.google.com/sample-sgk-001' },
      { name: 'Ravi V.', topic: 'Higher studies abroad', meetLink: 'https://meet.google.com/sample-rvi-002' },
      { name: 'Anitha M.', topic: 'Government exams and civil services', meetLink: 'https://meet.google.com/sample-anm-003' },
    ]);
    const times = ['10:00', '11:00', '14:00', '16:00'];
    const today = new Date();
    for (const c of list) {
      for (let d = 1; d <= 5; d++) {
        const day = new Date(today.getTime() + d * 86400000 + 330 * 60000).toISOString().slice(0, 10);
        for (const t of times) {
          await Slot.create({ counsellor: c._id, start: fromIST(day, t), durationMin: s.durationMin, price: t < '12:00' ? 500 : 800 });
        }
      }
    }
    console.log('Sample counsellors and slots created');

    if (process.env.NODE_ENV !== 'production') {
      const logins = ['sangeetha', 'ravi', 'anitha'];
      for (let i = 0; i < list.length; i++) {
        await User.create({
          name: list[i].name,
          email: `${logins[i]}@careerthunai.example`,
          phone: '',
          passwordHash: await bcrypt.hash('counsellor123', 10),
          role: 'counsellor',
          counsellor: list[i]._id,
        });
      }
      console.log('Demo counsellor logins: sangeetha@ / ravi@ / anitha@careerthunai.example, password counsellor123');
    }
  }
}

module.exports = { run };

if (require.main === module) {
  if (!process.env.MONGO_URI) {
    console.error('Set MONGO_URI in .env first');
    process.exit(1);
  }
  mongoose
    .connect(process.env.MONGO_URI)
    .then(run)
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
