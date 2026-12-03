const mongoose = require('mongoose');

// A slot is open until a student starts paying (held for a few minutes),
// then booked once payment is verified.
const slotSchema = new mongoose.Schema(
  {
    counsellor: { type: mongoose.Schema.Types.ObjectId, ref: 'Counsellor', required: true },
    start: { type: Date, required: true },
    durationMin: { type: Number, required: true },
    price: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['open', 'held', 'booked'], default: 'open' },
    heldBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    heldUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

slotSchema.index({ counsellor: 1, start: 1 }, { unique: true });

module.exports = mongoose.model('Slot', slotSchema);
