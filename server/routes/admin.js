const router = require('express').Router();
const mongoose = require('mongoose');
const User = require('../models/User');
const Counsellor = require('../models/Counsellor');
const Slot = require('../models/Slot');
const Booking = require('../models/Booking');
const Setting = require('../models/Setting');
const Holiday = require('../models/Holiday');
const Proof = require('../models/Proof');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { fromIST, overlapsLunch, istDate } = require('../utils/time');
const { createSlots } = require('../utils/bulkSlots');
const bcrypt = require('bcryptjs');
const { sendLink, sendCancellation, sendPaymentRejected } = require('../utils/notify');
const { confirmPaid } = require('../utils/confirm');

const validId = (id) => mongoose.isValidObjectId(id);

router.use(requireAuth, requireAdmin);

/* ---------- dashboard ---------- */
router.get('/dashboard', async (req, res) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const paid = { status: { $in: ['CONFIRMED', 'COMPLETED'] } };
  const [bookings, openSlots, students, revenue, latest, pendingVerify] = await Promise.all([
    Booking.countDocuments(paid),
    Slot.countDocuments({ status: 'open', start: { $gt: now } }),
    User.countDocuments({ role: 'student' }),
    Booking.aggregate([{ $match: { ...paid, createdAt: { $gte: monthStart } } }, { $group: { _id: null, sum: { $sum: '$amount' } } }]),
    Booking.find(paid).sort('-createdAt').limit(5).populate('user', 'name').populate('slot', 'start').populate('counsellor', 'name'),
    Booking.countDocuments({ status: 'VERIFYING' }),
  ]);
  res.json({ bookings, openSlots, students, revenueThisMonth: revenue[0]?.sum || 0, latest, pendingVerify });
});

/* ---------- counsellors ---------- */
router.get('/counsellors', async (req, res) => {
  const list = await Counsellor.find().sort('createdAt').lean();
  const logins = await User.find({ role: 'counsellor' }).select('email counsellor').lean();
  const byC = Object.fromEntries(logins.map((u) => [String(u.counsellor), u.email]));
  res.json(list.map((c) => ({ ...c, loginEmail: byC[String(c._id)] || '' })));
});

// Create or update the login of a counsellor. Password is required the first time.
router.post('/counsellors/:id/login', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const c = await Counsellor.findById(req.params.id);
  if (!c) return res.status(404).json({ error: 'Counsellor not found' });
  const email = String((req.body || {}).email || '').trim().toLowerCase();
  const password = String((req.body || {}).password || '');
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid login email' });
  if (password && password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const clash = await User.findOne({ email, counsellor: { $ne: c._id } });
  if (clash) return res.status(409).json({ error: 'This email is already used by another account' });

  let user = await User.findOne({ role: 'counsellor', counsellor: c._id });
  if (!user) {
    if (!password) return res.status(400).json({ error: 'Set a password for the new login' });
    user = new User({ role: 'counsellor', counsellor: c._id, passwordHash: await bcrypt.hash(password, 10) });
  } else if (password) {
    user.passwordHash = await bcrypt.hash(password, 10);
  }
  user.name = c.name;
  user.email = email;
  await user.save();
  res.json({ ok: true, loginEmail: user.email });
});

router.post('/counsellors', async (req, res) => {
  const { name, topic, meetLink } = req.body || {};
  if (!name || !topic) return res.status(400).json({ error: 'Name and topic are required' });
  res.status(201).json(await Counsellor.create({ name, topic, meetLink }));
});

router.put('/counsellors/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const { name, topic, meetLink } = req.body || {};
  const c = await Counsellor.findByIdAndUpdate(req.params.id, { name, topic, meetLink }, { returnDocument: 'after', runValidators: true });
  if (!c) return res.status(404).json({ error: 'Counsellor not found' });
  res.json(c);
});

router.delete('/counsellors/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  if ((await Counsellor.countDocuments()) < 2) return res.status(400).json({ error: 'Keep at least one counsellor' });
  if (await Booking.exists({ counsellor: req.params.id, status: 'CONFIRMED' })) {
    return res.status(400).json({ error: "Cancel this counsellor's bookings first" });
  }
  await Slot.deleteMany({ counsellor: req.params.id });
  await User.deleteMany({ role: 'counsellor', counsellor: req.params.id });
  await Counsellor.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

/* ---------- slots ---------- */
router.get('/slots', async (req, res) => {
  const list = await Slot.find({ start: { $gt: new Date(Date.now() - 86400000) } })
    .sort('start')
    .populate('counsellor', 'name');
  res.json(list);
});

router.post('/slots', async (req, res) => {
  const { counsellor, date, time, price } = req.body || {};
  if (!validId(counsellor) || !/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^\d{2}:\d{2}$/.test(time || '')) {
    return res.status(400).json({ error: 'Counsellor, date and time are required' });
  }
  const holiday = await Holiday.findOne({ date });
  if (holiday) return res.status(400).json({ error: `That day is a holiday (${holiday.label})` });
  const s = await Setting.get();
  const start = fromIST(date, time);
  if (Number.isNaN(start.getTime()) || start < new Date()) return res.status(400).json({ error: 'Pick a future date and time' });
  if (overlapsLunch(start, s.durationMin, s.lunchFrom, s.lunchTo)) {
    return res.status(400).json({ error: `That time overlaps the lunch break (${s.lunchFrom} to ${s.lunchTo})` });
  }
  // Same counsellor cannot have two overlapping sessions.
  const end = new Date(start.getTime() + s.durationMin * 60000);
  const clash = await Slot.exists({
    counsellor,
    start: { $lt: end, $gt: new Date(start.getTime() - s.durationMin * 60000) },
  });
  if (clash) return res.status(409).json({ error: 'This counsellor already has a slot at that time' });
  const slot = await Slot.create({
    counsellor,
    start,
    durationMin: s.durationMin,
    price: price === undefined || price === '' ? s.defaultPrice : Number(price),
  });
  res.status(201).json(slot);
});

// Create many slots at once (see utils/bulkSlots.js for the rules).
router.post('/slots/bulk', async (req, res) => {
  const { counsellors } = req.body || {};
  const ids = counsellors === 'all' ? (await Counsellor.find().select('_id')).map((c) => c._id) : [counsellors].filter(validId);
  if (!ids.length) return res.status(400).json({ error: 'Choose a counsellor' });
  res.status(201).json(await createSlots({ ...req.body, ids }));
});

/* ---------- holidays ---------- */
router.get('/holidays', async (req, res) => {
  const today = istDate(new Date());
  res.json(await Holiday.find({ date: { $gte: today } }).sort('date'));
});

// Mark days as holidays. Open slots on those days are deleted; booked slots are kept and reported.
router.post('/holidays', async (req, res) => {
  const { dates, label } = req.body || {};
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  const list = [...new Set(Array.isArray(dates) ? dates : [])].filter((d) => dateRe.test(d));
  if (!list.length) return res.status(400).json({ error: 'Pick at least one date on the calendar' });
  if (list.length > 124) return res.status(400).json({ error: 'Choose up to 124 days at a time' });

  let removedSlots = 0;
  let bookedKept = 0;
  for (const date of list) {
    await Holiday.findOneAndUpdate({ date }, { date, label: (label || 'Holiday').trim() || 'Holiday' }, { upsert: true });
    const from = fromIST(date, '00:00');
    const to = new Date(from.getTime() + 86400000);
    removedSlots += (await Slot.deleteMany({ start: { $gte: from, $lt: to }, status: 'open' })).deletedCount;
    bookedKept += await Slot.countDocuments({ start: { $gte: from, $lt: to }, status: { $in: ['booked', 'held'] } });
  }
  res.status(201).json({ added: list.length, removedSlots, bookedKept });
});

router.delete('/holidays/:date', async (req, res) => {
  await Holiday.deleteOne({ date: req.params.date });
  res.json({ ok: true });
});

router.delete('/slots/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const slot = await Slot.findById(req.params.id);
  if (!slot) return res.status(404).json({ error: 'Slot not found' });
  if (slot.status !== 'open') return res.status(400).json({ error: 'Only open slots can be deleted. Cancel the booking instead.' });
  await slot.deleteOne();
  res.json({ ok: true });
});

/* ---------- bookings ---------- */
router.get('/bookings', async (req, res) => {
  const list = await Booking.find({ status: { $ne: 'PENDING' } })
    .sort('-createdAt')
    .populate('user', 'name email phone')
    .populate('slot', 'start durationMin')
    .populate('counsellor', 'name');
  const withProof = new Set((await Proof.find({ booking: { $in: list.map((b) => b._id) } }).select('booking')).map((p) => String(p.booking)));
  res.json(list.map((b) => ({ ...b.toObject(), hasProof: withProof.has(String(b._id)) })));
});

// The payment screenshot of a UPI booking. Only the admin can open it.
router.get('/bookings/:id/proof', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const p = await Proof.findOne({ booking: req.params.id });
  if (!p) return res.status(404).json({ error: 'No screenshot uploaded' });
  res.set({ 'Content-Type': p.contentType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  res.send(p.data);
});

router.post('/bookings/send-links', async (req, res) => {
  const pending = await Booking.find({ status: 'CONFIRMED', linkSentAt: null });
  let sent = 0;
  for (const b of pending) {
    try {
      await sendLink(b);
      sent++;
    } catch (e) {
      console.error('send link failed:', e.message);
    }
  }
  res.json({ sent });
});

router.post('/bookings/:id/send-link', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const b = await Booking.findOne({ _id: req.params.id, status: 'CONFIRMED' });
  if (!b) return res.status(404).json({ error: 'Confirmed booking not found' });
  await sendLink(b);
  res.json({ ok: true, linkSentAt: b.linkSentAt });
});

// Cancel on request: frees the slot. Any refund is paid by hand from the Razorpay dashboard.
router.post('/bookings/:id/cancel', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const b = await Booking.findOne({ _id: req.params.id, status: 'CONFIRMED' });
  if (!b) return res.status(404).json({ error: 'Confirmed booking not found' });
  b.status = 'CANCELLED';
  await b.save();
  await Slot.updateOne({ _id: b.slot }, { status: 'open', heldBy: null, heldUntil: null });
  sendCancellation(b).catch((e) => console.error('cancel notice failed:', e.message));
  res.json({ ok: true });
});

// UPI payments: the admin checks the money arrived in their UPI app, then confirms or rejects.
router.post('/bookings/:id/confirm-payment', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const b = await Booking.findOne({ _id: req.params.id, status: 'VERIFYING' });
  if (!b) return res.status(404).json({ error: 'This payment is not waiting for confirmation' });
  const ok = await confirmPaid(b, 'upi:' + (b.utr || b.upiRef));
  if (!ok) {
    return res.status(409).json({ error: 'The slot was taken while this payment was waiting. The booking was cancelled: refund the student by hand.' });
  }
  res.json({ ok: true });
});

router.post('/bookings/:id/reject-payment', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const b = await Booking.findOne({ _id: req.params.id, status: 'VERIFYING' });
  if (!b) return res.status(404).json({ error: 'This payment is not waiting for confirmation' });
  b.status = 'CANCELLED';
  await b.save();
  await Slot.updateOne({ _id: b.slot, heldBy: b.user, status: 'held' }, { status: 'open', heldBy: null, heldUntil: null });
  sendPaymentRejected(b).catch((e) => console.error('reject notice failed:', e.message));
  res.json({ ok: true });
});

/* ---------- settings ---------- */
router.get('/settings', async (req, res) => res.json(await Setting.get()));

router.put('/settings', async (req, res) => {
  const b = req.body || {};
  const s = await Setting.get();
  const time = /^\d{2}:\d{2}$/;
  if (b.durationMin !== undefined) s.durationMin = Math.max(5, Number(b.durationMin) || s.durationMin);
  if (b.defaultPrice !== undefined) s.defaultPrice = Math.max(0, Number(b.defaultPrice) || 0);
  if (time.test(b.lunchFrom || '')) s.lunchFrom = b.lunchFrom;
  if (time.test(b.lunchTo || '')) s.lunchTo = b.lunchTo;
  if (b.reminderMin !== undefined) s.reminderMin = Math.max(1, Number(b.reminderMin) || s.reminderMin);
  if (b.cancelHours !== undefined) s.cancelHours = Math.max(0, Number(b.cancelHours) || 0);
  if (b.cancelContact !== undefined) s.cancelContact = String(b.cancelContact);
  if (['razorpay', 'upi'].includes(b.paymentMode)) s.paymentMode = b.paymentMode;
  if (b.upiId !== undefined) {
    const v = String(b.upiId).trim();
    if (v && !/^[\w.\-]{2,}@[a-zA-Z][a-zA-Z0-9]{1,}$/.test(v)) return res.status(400).json({ error: 'Enter a valid UPI ID like name@bank' });
    s.upiId = v;
  }
  if (b.upiName !== undefined) s.upiName = String(b.upiName).trim().slice(0, 40);
  if (b.whatsapp !== undefined) {
    const d = String(b.whatsapp).replace(/\D/g, '');
    if (d && (d.length < 10 || d.length > 15)) return res.status(400).json({ error: 'Enter the WhatsApp number with country code, for example 919876543210' });
    s.whatsapp = d.length === 10 ? '91' + d : d;
  }
  if (s.paymentMode === 'upi' && (!s.upiId || !s.whatsapp)) {
    return res.status(400).json({ error: 'Enter the UPI ID and the WhatsApp number before choosing UPI payment' });
  }
  await s.save();
  res.json(s);
});

module.exports = router;
