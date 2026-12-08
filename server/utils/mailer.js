const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST) return null;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
}

// Brevo's HTTPS API. Needed on hosts that block SMTP ports (Railway below the Pro plan).
async function sendViaBrevo({ to, subject, text }) {
  const from = process.env.MAIL_FROM || '';
  const m = from.match(/^\s*"?(.*?)"?\s*<(.+)>\s*$/);
  const sender = m ? { name: m[1] || 'Careerthunai', email: m[2] } : { name: 'Careerthunai', email: from.trim() };
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender, to: [{ email: to }], subject, textContent: text }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Brevo error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  console.log(`[email:brevo] sent to=${to} subject="${subject}"`);
  return { mocked: false };
}

// Sends an email with Brevo if BREVO_API_KEY is set, otherwise SMTP. With neither it prints the email to the console so
// the flow can be tested locally.
async function sendEmail({ to, subject, text }) {
  if (process.env.BREVO_API_KEY) return sendViaBrevo({ to, subject, text });
  const t = getTransporter();
  if (!t) {
    console.log(`[email:console] to=${to} subject="${subject}"\n${text}\n`);
    return { mocked: true };
  }
  await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
  return { mocked: false };
}

module.exports = { sendEmail };
