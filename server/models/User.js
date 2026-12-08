const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'admin', 'counsellor'], default: 'student' },
    // Set for counsellor logins: which counsellor profile this account belongs to.
    counsellor: { type: mongoose.Schema.Types.ObjectId, ref: 'Counsellor', default: null },
    // Password reset: only a hash of the emailed token is kept.
    resetTokenHash: { type: String },
    resetExpires: { type: Date },
    // Logins made before this time stop working.
    passwordChangedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
