const { formatIST } = require('./time');

const enc = encodeURIComponent;

// UPI payment link (opens a UPI app on a phone and is what the QR code contains).
function upiLink(settings, booking) {
  const note = `${booking.upiRef} Careerthunai session`;
  return (
    `upi://pay?pa=${enc(settings.upiId)}&pn=${enc(settings.upiName || 'Careerthunai')}` +
    `&am=${Number(booking.amount).toFixed(2)}&cu=INR&tn=${enc(note)}`
  );
}

// wa.me link that opens a chat with the admin and a ready-made message.
// The student attaches the payment screenshot in the chat; a link cannot attach files.
function whatsappLink(settings, booking, user, counsellor, slot) {
  const lines = [
    `Hi, I have paid Rs ${booking.amount} for my Careerthunai session.`,
    `Name: ${user.name}`,
    `Booking ref: ${booking.upiRef}`,
    `Session: ${counsellor.name}, ${formatIST(slot.start)}`,
  ];
  if (booking.utr) lines.push(`UTR: ${booking.utr}`);
  lines.push('Screenshot attached.');
  return `https://wa.me/${settings.whatsapp}?text=${enc(lines.join('\n'))}`;
}

module.exports = { upiLink, whatsappLink };
