const mongoose = require('mongoose');

// One document holds all admin settings.
const settingSchema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true },
  durationMin: { type: Number, default: 45 },
  defaultPrice: { type: Number, default: 500 },
  lunchFrom: { type: String, default: '13:00' },
  lunchTo: { type: String, default: '14:00' },
  reminderMin: { type: Number, default: 10 },
  cancelHours: { type: Number, default: 24 },
  cancelContact: { type: String, default: '' },
  // How students pay: Razorpay, or manual UPI (QR code, then the admin confirms the payment).
  paymentMode: { type: String, enum: ['razorpay', 'upi'], default: 'razorpay' },
  upiId: { type: String, default: '' },
  upiName: { type: String, default: '' },
  whatsapp: { type: String, default: '' }, // digits with country code, e.g. 919876543210
});

settingSchema.statics.get = async function () {
  return this.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, returnDocument: 'after' });
};

module.exports = mongoose.model('Setting', settingSchema);
