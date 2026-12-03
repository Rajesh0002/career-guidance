const crypto = require('crypto');
const Razorpay = require('razorpay');

// Without RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET the app runs in demo mode:
// orders are fake and the client confirms payment without a real charge.
// Demo mode is switched off automatically in production.
const hasKeys = !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
const isMock = !hasKeys && process.env.NODE_ENV !== 'production';

let client = null;
if (hasKeys) {
  client = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
}

async function createOrder(amountRupees, receipt) {
  if (isMock) return { id: `order_demo_${Date.now()}`, amount: amountRupees * 100 };
  if (!client) throw new Error('Razorpay keys are not configured');
  return client.orders.create({ amount: amountRupees * 100, currency: 'INR', receipt });
}

function verifySignature(orderId, paymentId, signature) {
  if (isMock) return signature === 'demo_signature';
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { createOrder, verifySignature, isMock, keyId: process.env.RAZORPAY_KEY_ID || '' };
