const router = require('express').Router();
const mongoose = require('mongoose');
const Counsellor = require('../models/Counsellor');
const Slot = require('../models/Slot');
const Booking = require('../models/Booking');
const Holiday = require('../models/Holiday');
const { requireAuth, requireCounsellor } = require('../middleware/auth');
const { createSlots } = require('../utils/bulkSlots');
const { istDate } = require('../utils/time');

// Everything here is limited to the logged-in counsellor's own data.
router.use(requireAuth, requireCounsellor);

router.get('/me', async (req, res) => {
  const c = await Counsellor.findById(req.user.counsellor);
  if (!c) return res.status(404).json({ error: 'Counsellor profile not found' });
  res.json({ name: c.name, topic: c.topic, meetLink: c.meetLink });
});

// Sessions with student contact details. Payment totals are not shown here.
router.get('/sessions', async (req, res) => {
  const list = await Booking.find({ counsellor: req.user.counsellor, status: { $in: ['CONFIRMED', 'COMPLETED', 'CANCELLED'] } })
    .populate('user', 'name email phone')
    .populate('slot', 'start durationMin');
  res.json(
    list
      .filter((b) => b.slot)
      .map((b) => ({
        id: b._id,
        status: b.status,
        start: b.slot.start,
        durationMin: b.slot.durationMin,
        student: { name: b.user?.name, email: b.user?.email, phone: b.user?.phone },
      }))
      .sort((a, b) => new Date(a.start) - new Date(b.start))
  );
});

router.get('/slots', async (req, res) => {
  res.json(await Slot.find({ counsellor: req.user.counsellor, start: { $gt: new Date(Date.now() - 86400000) } }).sort('start'));
});

// The counsellor picks days and hours. Price is always the admin's default price.
router.post('/slots/bulk', async (req, res) => {
  const { dates, startTime, endTime } = req.body || {};
  res.status(201).json(await createSlots({ ids: [req.user.counsellor], dates, startTime, endTime }));
});

router.delete('/slots/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const slot = await Slot.findOne({ _id: req.params.id, counsellor: req.user.counsellor });
  if (!slot) return res.status(404).json({ error: 'Slot not found' });
  if (slot.status !== 'open') return res.status(400).json({ error: 'Only open slots can be deleted. Ask the admin to cancel the booking.' });
  await slot.deleteOne();
  res.json({ ok: true });
});

router.get('/holidays', async (req, res) => {
  res.json(await Holiday.find({ date: { $gte: istDate(new Date()) } }).sort('date').select('date label -_id'));
});

module.exports = router;
