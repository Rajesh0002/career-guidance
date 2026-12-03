const crypto = require('crypto');
const Booking = require('../models/Booking');
const { confirmPaid } = require('../utils/confirm');

// Razorpay webhook: confirms bookings even if the student closed the tab after paying.
// In the Razorpay dashboard add a webhook to  https://YOUR-DOMAIN/api/payments/webhook
// with events "payment.captured" and "order.paid", and set RAZORPAY_WEBHOOK_SECRET to the same secret.
// It must receive the raw body, so it is registered before express.json().
async function handler(req, res) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ error: 'Webhook secret is not configured' });

  const raw = req.body; // Buffer
  const given = String(req.headers['x-razorpay-signature'] || '');
  const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(400).json({ error: 'Bad signature' });

  let event;
  try {
    event = JSON.parse(raw.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Bad body' });
  }

  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const payment = event.payload?.payment?.entity;
    const orderId = payment?.order_id || event.payload?.order?.entity?.id;
    if (orderId && payment?.id) {
      const booking = await Booking.findOne({ razorpayOrderId: orderId });
      // PENDING, or CANCELLED by the student closing the window while the money was already taken.
      if (booking && ['PENDING', 'CANCELLED'].includes(booking.status) && !booking.razorpayPaymentId) {
        const ok = await confirmPaid(booking, payment.id);
        if (!ok) console.error(`Paid but slot lost for booking ${booking._id}: refund payment ${payment.id} by hand`);
      }
    }
  }
  res.json({ ok: true }); // always answer 200 for events we handled or ignore, so Razorpay does not retry forever
}

module.exports = { handler };
