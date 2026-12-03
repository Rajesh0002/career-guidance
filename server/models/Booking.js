const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    slot: { type: mongoose.Schema.Types.ObjectId, ref: 'Slot', required: true },
    counsellor: { type: mongoose.Schema.Types.ObjectId, ref: 'Counsellor', required: true },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'VERIFYING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'],
      default: 'PENDING',
    },
    paymentMethod: { type: String, enum: ['razorpay', 'upi'], default: 'razorpay' },
    upiRef: { type: String, default: '' }, // short reference put in the UPI note
    utr: { type: String, default: '' }, // bank transaction number typed by the student
    claimedAt: { type: Date, default: null },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
    confirmationSentAt: { type: Date, default: null },
    linkSentAt: { type: Date, default: null },
    reminderSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Booking', bookingSchema);
