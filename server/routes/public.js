const router = require('express').Router();
const Counsellor = require('../models/Counsellor');
const Slot = require('../models/Slot');
const Setting = require('../models/Setting');
const Holiday = require('../models/Holiday');
const { istDate } = require('../utils/time');

// Landing page: counsellors (no session links are exposed here).
router.get('/counsellors', async (req, res) => {
  const list = await Counsellor.find().select('name topic').sort('createdAt');
  res.json(list);
});

router.get('/settings', async (req, res) => {
  const s = await Setting.get();
  res.json({
    durationMin: s.durationMin,
    lunchFrom: s.lunchFrom,
    lunchTo: s.lunchTo,
    cancelHours: s.cancelHours,
    cancelContact: s.cancelContact,
    reminderMin: s.reminderMin,
    paymentMode: s.paymentMode,
  });
});

// Upcoming holidays, so students know why a day has no slots.
router.get('/holidays', async (req, res) => {
  const today = istDate(new Date());
  res.json(await Holiday.find({ date: { $gte: today } }).sort('date').select('date label -_id'));
});

// Bookable slots for one counsellor: future, and open (or with an expired hold).
router.get('/slots', async (req, res) => {
  const { counsellor } = req.query;
  if (!counsellor) return res.status(400).json({ error: 'counsellor is required' });
  const now = new Date();
  const slots = await Slot.find({
    counsellor,
    start: { $gt: now },
    $or: [{ status: 'open' }, { status: 'held', heldUntil: { $lt: now } }],
  })
    .sort('start')
    .select('start durationMin price');
  // Booked slots are not returned at all, so they disappear for other students.
  res.json(slots);
});

module.exports = router;
