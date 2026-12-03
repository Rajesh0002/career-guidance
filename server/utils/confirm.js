const Slot = require('../models/Slot');
const { sendConfirmation } = require('./notify');

// Confirms a booking after a verified payment. Used by the checkout callback and the Razorpay webhook,
// so whichever arrives first wins and the other does nothing.
// Returns true when the booking is confirmed, false if the slot was lost (the booking is cancelled
// and the admin must refund by hand).
async function confirmPaid(booking, paymentId) {
  if (booking.status === 'CONFIRMED') return true;

  // The hold may have expired while paying; still honour a verified payment if the slot is free.
  const slot = await Slot.findOneAndUpdate(
    { _id: booking.slot, $or: [{ heldBy: booking.user }, { status: 'open' }] },
    { status: 'booked', heldBy: booking.user, heldUntil: null },
    { returnDocument: 'after' }
  );
  booking.razorpayPaymentId = paymentId;
  if (!slot) {
    booking.status = 'CANCELLED';
    await booking.save();
    return false;
  }
  booking.status = 'CONFIRMED';
  await booking.save();
  // Do not make the caller wait for email and SMS.
  sendConfirmation(booking).catch((e) => console.error('confirmation failed:', e.message));
  return true;
}

module.exports = { confirmPaid };
