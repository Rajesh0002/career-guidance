const mongoose = require('mongoose');

const counsellorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    topic: { type: String, required: true, trim: true },
    meetLink: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Counsellor', counsellorSchema);
