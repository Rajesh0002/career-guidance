const cron = require('node-cron');
const Booking = require('../models/Booking');
const Slot = require('../models/Slot');
const Setting = require('../models/Setting');
const { sendReminder } = require('./notify');

async function tick() {
  const now = new Date();
  const s = await Setting.get();

  // Confirmed bookings whose session starts within the reminder window.
  const windowEnd = new Date(now.getTime() + s.reminderMin * 60000);
  const slots = await Slot.find({ status: 'booked', start: { $gt: now, $lte: windowEnd } }).select('_id');
  if (slots.length) {
    const due = await Booking.find({
      slot: { $in: slots.map((x) => x._id) },
      status: 'CONFIRMED',
      reminderSentAt: null,
    });
    for (const b of due) {
      try {
        await sendReminder(b);
      } catch (e) {
        console.error('reminder failed:', e.message);
      }
    }
  }

  // Release expired payment holds.
  await Slot.updateMany({ status: 'held', heldUntil: { $lt: now } }, { status: 'open', heldBy: null, heldUntil: null });

  // Mark finished sessions as completed.
  const finished = await Slot.find({ status: 'booked' }).select('_id start durationMin');
  const doneIds = finished.filter((x) => x.start.getTime() + x.durationMin * 60000 < now.getTime()).map((x) => x._id);
  if (doneIds.length) {
    await Booking.updateMany({ slot: { $in: doneIds }, status: 'CONFIRMED' }, { status: 'COMPLETED' });
  }
}

function startReminders() {
  cron.schedule('* * * * *', () => tick().catch((e) => console.error('scheduler:', e.message)));
  console.log('Reminder scheduler running (every minute)');
}

module.exports = { startReminders, tick };
