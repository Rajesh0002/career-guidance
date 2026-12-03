const mongoose = require('mongoose');

// Payment screenshot uploaded by a student for a manual UPI payment.
// Kept in its own collection so booking lists stay small. Only the admin can read it.
const proofSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Proof', proofSchema);
