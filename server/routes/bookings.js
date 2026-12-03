const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Slot = require('../models/Slot');
const Booking = require('../models/Booking');
const Setting = require('../models/Setting');
const Counsellor = require('../models/Counsellor');
const Proof = require('../models/Proof');
const User = require('../models/User');
const { requireAuth, requireStudent } = require('../middleware/auth');
const { createOrder, verifySignature, isMock, keyId } = require('../utils/razorpay');
const { confirmPaid } = require('../utils/confirm');
const { upiLink, whatsappLink } = require('../utils/upi');
const { sendEmail } = require('../utils/mailer');
const { formatIST } = require('../utils/time');

const HOLD_MINUTES = 10; // Razorpay checkout
const UPI_HOLD_MINUTES = 15; // time to scan and pay
const VERIFY_HOLD_HOURS = 48; // slot stays reserved while the admin checks a UPI payment
const validId = (id) => mongoose.isValidObjectId(id);

router.use(requireAuth, requireStudent);

// Step 1: hold the slot, then either create a Razorpay order or start a manual UPI payment.
router.post('/order', async (req, res) => {
  const { slotId } = req.body || {};
  if (!validId(slotId)) return res.status(400).json({ error: 'Invalid slot' });
  const settings = await Setting.get();
  const upi = settings.paymentMode === 'upi';
  if (upi && (!settings.upiId || !settings.whatsapp)) {
    return res.status(503).json({ error: 'Payments are not set up yet. Please contact the admin.' });
  }
  const now = new Date();

  // A student cannot lock many slots at once without paying.
  const holding = await Slot.countDocuments({ heldBy: req.user._id, status: 'held', heldUntil: { $gt: now } });
  if (holding >= 3) {
    return res.status(409).json({ error: 'You already have 3 bookings waiting for payment. Finish or cancel one first.' });
  }

  const holdMin = upi ? UPI_HOLD_MINUTES : HOLD_MINUTES;
  // Atomic hold: only one student can win this slot.
  const slot = await Slot.findOneAndUpdate(
    {
      _id: slotId,
      start: { $gt: now },
      $or: [{ status: 'open' }, { status: 'held', heldUntil: { $lt: now } }],
    },
    { status: 'held', heldBy: req.user._id, heldUntil: new Date(now.getTime() + holdMin * 60000) },
    { returnDocument: 'after' }
  );
  if (!slot) return res.status(409).json({ error: 'Sorry, this slot was just taken. Please pick another.' });

  try {
    const booking = await Booking.create({
      user: req.user._id,
      slot: slot._id,
      counsellor: slot.counsellor,
      amount: slot.price,
      paymentMethod: upi ? 'upi' : 'razorpay',
    });

    if (upi) {
      booking.upiRef = 'CT' + String(booking._id).slice(-6).toUpperCase();
      await booking.save();
      const counsellor = await Counsellor.findById(slot.counsellor);
      return res.json({
        method: 'upi',
        bookingId: booking._id,
        amount: slot.price,
        ref: booking.upiRef,
        upiId: settings.upiId,
        payeeName: settings.upiName || 'Careerthunai',
        upiLink: upiLink(settings, booking),
        whatsappLink: whatsappLink(settings, booking, req.user, counsellor, slot),
        holdMinutes: holdMin,
      });
    }

    const order = await createOrder(slot.price, String(booking._id));
    booking.razorpayOrderId = order.id;
    await booking.save();
    res.json({
      method: 'razorpay',
      bookingId: booking._id,
      orderId: order.id,
      amount: order.amount,
      keyId,
      demo: isMock,
      holdMinutes: holdMin,
    });
  } catch (e) {
    await Slot.updateOne({ _id: slot._id }, { status: 'open', heldBy: null, heldUntil: null });
    throw e;
  }
});

// UPI: the student says they have paid (optionally with the bank transaction number).
// The slot stays reserved for up to 48 hours until the admin confirms or rejects the payment.
router.post('/:id/claim', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid booking' });
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user._id, paymentMethod: 'upi' });
  if (!booking || !['PENDING', 'VERIFYING'].includes(booking.status)) return res.status(404).json({ error: 'Booking not found' });

  const utr = String((req.body || {}).utr || '').trim();
  if (utr && !/^[A-Za-z0-9]{6,30}$/.test(utr)) return res.status(400).json({ error: 'The transaction number should be 6 to 30 letters or digits' });

  const now = new Date();
  const slot = await Slot.findOneAndUpdate(
    { _id: booking.slot, $or: [{ status: 'held', heldBy: req.user._id }, { status: 'open' }] },
    { status: 'held', heldBy: req.user._id, heldUntil: new Date(now.getTime() + VERIFY_HOLD_HOURS * 3600000) },
    { returnDocument: 'after' }
  );
  if (!slot) {
    booking.status = 'CANCELLED';
    await booking.save();
    return res.status(409).json({ error: 'The payment time ran out and the slot was taken. If you paid, contact the admin.' });
  }

  const first = booking.status === 'PENDING';
  booking.status = 'VERIFYING';
  booking.utr = utr;
  booking.claimedAt = now;
  await booking.save();

  const settings = await Setting.get();
  const counsellor = await Counsellor.findById(booking.counsellor);
  if (first) {
    // Tell the admin there is a payment to check.
    const admins = await User.find({ role: 'admin' }).select('email');
    const text = `${req.user.name} says they paid Rs ${booking.amount} (ref ${booking.upiRef}${utr ? ', UTR ' + utr : ''}) for ${counsellor.name} on ${formatIST(slot.start)}.\nCheck your UPI app, then press "Confirm payment" in Admin > Bookings.`;
    admins.forEach((a) => sendEmail({ to: a.email, subject: 'Careerthunai: payment to verify', text }).catch((e) => console.error('admin alert failed:', e.message)));
  }
  res.json({ ok: true, ref: booking.upiRef, whatsappLink: whatsappLink(settings, booking, req.user, counsellor, slot) });
});

// Step 2: payment finished. Verify the signature, then confirm the booking.
router.post('/verify', async (req, res) => {
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!validId(bookingId)) return res.status(400).json({ error: 'Invalid booking' });
  const booking = await Booking.findOne({ _id: bookingId, user: req.user._id });
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (booking.status === 'CONFIRMED') return res.json({ ok: true, bookingId: booking._id });
  if (booking.status !== 'PENDING' || booking.razorpayOrderId !== razorpay_order_id) {
    return res.status(400).json({ error: 'This payment does not match the booking' });
  }
  if (!verifySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    return res.status(400).json({ error: 'Payment could not be verified' });
  }

  const confirmed = await confirmPaid(booking, razorpay_payment_id);
  if (!confirmed) {
    return res.status(409).json({ error: 'The slot was released before payment finished. Contact the admin for a refund.' });
  }
  res.json({ ok: true, bookingId: booking._id });
});

// Payment screenshot upload (UPI). The browser sends the image bytes as the request body.
// The type is decided from the file's own first bytes, never from the header or file name.
function imageType(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

router.post('/:id/proof', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '2mb' }), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid booking' });
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user._id, paymentMethod: 'upi' });
  if (!booking || !['PENDING', 'VERIFYING'].includes(booking.status)) return res.status(404).json({ error: 'Booking not found' });
  const body = req.body;
  if (!Buffer.isBuffer(body) || !body.length) return res.status(400).json({ error: 'Please choose an image (JPG, PNG or WebP, up to 2 MB)' });
  const type = imageType(body);
  if (!type) return res.status(400).json({ error: 'That file is not a valid image' });
  await Proof.findOneAndUpdate({ booking: booking._id }, { booking: booking._id, contentType: type, data: body }, { upsert: true });
  res.json({ ok: true });
});

// Student closed the payment window: release the slot.
router.post('/:id/abandon', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid booking' });
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user._id, status: 'PENDING' });
  if (booking) {
    booking.status = 'CANCELLED';
    await booking.save();
    await Slot.updateOne({ _id: booking.slot, heldBy: req.user._id, status: 'held' }, { status: 'open', heldBy: null, heldUntil: null });
  }
  res.json({ ok: true });
});

router.get('/mine', async (req, res) => {
  const list = await Booking.find({ user: req.user._id, status: { $ne: 'PENDING' } })
    .populate('slot', 'start durationMin')
    .populate('counsellor', 'name topic meetLink')
    .sort('-createdAt');
  const s = await Setting.get();
  const withProof = new Set((await Proof.find({ booking: { $in: list.map((b) => b._id) } }).select('booking')).map((p) => String(p.booking)));
  res.json({
    cancelHours: s.cancelHours,
    cancelContact: s.cancelContact,
    bookings: list.map((b) => ({
      id: b._id,
      status: b.status,
      method: b.paymentMethod,
      ref: b.upiRef,
      hasProof: withProof.has(String(b._id)),
      amount: b.amount,
      start: b.slot?.start,
      durationMin: b.slot?.durationMin,
      counsellor: { name: b.counsellor?.name, topic: b.counsellor?.topic },
      // The session link is shown only for confirmed bookings.
      meetLink: b.status === 'CONFIRMED' ? b.counsellor?.meetLink : '',
      // Waiting for the admin: lets the student open the WhatsApp chat again.
      whatsappLink: b.status === 'VERIFYING' && b.slot && b.counsellor ? whatsappLink(s, b, req.user, b.counsellor, b.slot) : '',
    })),
  });
});

module.exports = router;
