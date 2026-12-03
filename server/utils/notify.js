const { sendEmail } = require('./mailer');
const { sendSms } = require('./sms');
const { formatIST } = require('./time');
const Setting = require('../models/Setting');

async function load(booking) {
  await booking.populate([{ path: 'user' }, { path: 'slot' }, { path: 'counsellor' }]);
  return { user: booking.user, slot: booking.slot, c: booking.counsellor };
}

// Runs both channels, so one failing does not stop the other.
async function both(user, subject, text, sms) {
  const results = await Promise.allSettled([
    sendEmail({ to: user.email, subject, text }),
    user.phone ? sendSms(user.phone, sms) : Promise.resolve(),
  ]);
  results.forEach((r) => r.status === 'rejected' && console.error('notify failed:', r.reason.message));
}

async function sendConfirmation(booking) {
  const { user, slot, c } = await load(booking);
  const s = await Setting.get();
  const when = formatIST(slot.start);
  const text =
    `Hi ${user.name},\n\nYour session is booked.\n\nCounsellor: ${c.name} (${c.topic})\nWhen: ${when}\n` +
    `Paid: Rs ${booking.amount}\nSession link: ${c.meetLink || 'will be shared before the session'}\n\n` +
    `To cancel, contact: ${s.cancelContact || 'the admin'} (at least ${s.cancelHours} hours before).\n\nCareerthunai`;
  const sms = `Careerthunai: Session booked with ${c.name} on ${when}. Paid Rs ${booking.amount}. Link: ${c.meetLink || 'to follow'}`;
  await both(user, 'Your Careerthunai session is booked', text, sms);
  booking.confirmationSentAt = new Date();
  await booking.save();
}

async function sendLink(booking) {
  const { user, slot, c } = await load(booking);
  const when = formatIST(slot.start);
  const text = `Hi ${user.name},\n\nYour session with ${c.name} is on ${when}.\nJoin here: ${c.meetLink}\n\nCareerthunai`;
  const sms = `Careerthunai: Join your session with ${c.name} on ${when}: ${c.meetLink}`;
  await both(user, 'Your Careerthunai session link', text, sms);
  booking.linkSentAt = new Date();
  await booking.save();
}

async function sendReminder(booking) {
  const { user, slot, c } = await load(booking);
  const s = await Setting.get();
  const text = `Hi ${user.name},\n\nYour session with ${c.name} starts in ${s.reminderMin} minutes (${formatIST(slot.start)}).\nJoin here: ${c.meetLink}\n\nCareerthunai`;
  const sms = `Careerthunai: Your session with ${c.name} starts in ${s.reminderMin} min. Join: ${c.meetLink}`;
  await both(user, `Reminder: your session starts in ${s.reminderMin} minutes`, text, sms);
  booking.reminderSentAt = new Date();
  await booking.save();
}

async function sendCancellation(booking) {
  const { user, slot, c } = await load(booking);
  const text = `Hi ${user.name},\n\nYour session with ${c.name} on ${formatIST(slot.start)} has been cancelled. Any refund is handled by the admin.\n\nCareerthunai`;
  const sms = `Careerthunai: Your session with ${c.name} on ${formatIST(slot.start)} was cancelled.`;
  await both(user, 'Your Careerthunai session was cancelled', text, sms);
}

async function sendPaymentRejected(booking) {
  const { user, slot, c } = await load(booking);
  const s = await Setting.get();
  const text = `Hi ${user.name},\n\nWe could not find your payment of Rs ${booking.amount} for the session with ${c.name} on ${formatIST(slot.start)} (ref ${booking.upiRef}), so the slot was released.\nIf you did pay, please contact: ${s.cancelContact || 'the admin'} with your payment screenshot.\n\nCareerthunai`;
  const sms = `Careerthunai: Payment for your session on ${formatIST(slot.start)} (ref ${booking.upiRef}) was not found and the slot was released. Contact the admin if you paid.`;
  await both(user, 'Your Careerthunai payment was not found', text, sms);
}

module.exports = { sendConfirmation, sendLink, sendReminder, sendCancellation, sendPaymentRejected };
