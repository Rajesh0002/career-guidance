const mongoose = require('mongoose');

// A day with no sessions for anyone. `date` is the IST calendar date, "YYYY-MM-DD".
const holidaySchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    label: { type: String, trim: true, default: 'Holiday' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Holiday', holidaySchema);
